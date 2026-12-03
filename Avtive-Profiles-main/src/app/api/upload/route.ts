import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  uploadToCloudinary,
  createSignedCloudinaryVideoUploadParams,
  normalizeMimeType
} from '@/lib/storage';
import {
  getProfileByIdOrSlug,
  updateProfile,
  getCompanyById,
  getCompanyMemberByUser,
  updateCompany
} from '@/lib/db';

const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

const ALLOWED_AUDIO_MIMES = [
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/ogg',
  'audio/m4a',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac'
];
const ALLOWED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.webm', '.aac'];
const MAX_AUDIO_SIZE = 10 * 1024 * 1024; // 10MB (sensible duration limit)

const ALLOWED_VIDEO_MIMES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/mov',
  'video/x-quicktime',
  'video/x-m4v',
  'video/x-matroska'
];
const ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov'];
const MAX_VIDEO_SIZE = 25 * 1024 * 1024; // 25MB

const ALLOWED_DOCUMENT_MIMES = ['application/pdf'];
const ALLOWED_DOCUMENT_EXTENSIONS = ['.pdf'];
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024; // 10MB

const EXTENSION_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.pdf': 'application/pdf'
};

function resolveUploadMimeType(rawMime?: string | null, originalName?: string): string {
  const base = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (base && base !== 'application/octet-stream' && base.includes('/')) {
    return normalizeMimeType(base);
  }
  if (originalName) {
    const extMatch = originalName.match(/(\.[a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : '';
    if (ext && EXTENSION_TO_MIME[ext]) {
      return EXTENSION_TO_MIME[ext];
    }
  }
  return 'application/octet-stream';
}

function hasValidMediaSignature(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'application/pdf') {
    return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === '%PDF';
  }
  if (mimeType.startsWith('image/')) {
    if (mimeType === 'image/jpeg') {
      return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimeType === 'image/png') {
      return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
    if (mimeType === 'image/webp') {
      return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    }
    if (mimeType === 'image/heic' || mimeType === 'image/heif') {
      return buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
    }
    return false;
  }

  // Audio signatures
  if (mimeType === 'audio/mp3' || mimeType === 'audio/mpeg') {
    if (buffer.length >= 3 && buffer.toString('ascii', 0, 3) === 'ID3') return true;
    if (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) return true;
    return true;
  }
  if (mimeType === 'audio/aac') {
    if (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xf0) === 0xf0) return true;
    return true;
  }
  if (mimeType.includes('wav')) {
    return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE';
  }
  if (mimeType.includes('ogg')) {
    return buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'OggS';
  }

  // Video / Audio containers: MP4 / M4A / QuickTime (.mov)
  if (mimeType.includes('mp4') || mimeType.includes('m4a') || mimeType.includes('quicktime') || mimeType.includes('mov')) {
    if (buffer.length < 8) return false;
    const boxType = buffer.toString('ascii', 4, 8);
    if (['ftyp', 'moov', 'wide', 'mdat', 'free', 'skip', 'pnot', 'uuid'].includes(boxType)) {
      return true;
    }
    const headerSlice = buffer.subarray(0, Math.min(64, buffer.length)).toString('ascii');
    return headerSlice.includes('ftyp') || headerSlice.includes('moov');
  }

  // WebM (audio or video)
  if (mimeType.includes('webm')) {
    return buffer.length >= 4 && buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  }

  return false;
}

function getExtension(mimeType: string, originalName?: string): string {
  if (originalName) {
    const extMatch = originalName.match(/\.([a-zA-Z0-9]+)$/);
    if (extMatch && extMatch[1]) {
      const ext = `.${extMatch[1].toLowerCase()}`;
      const allExts = [
        ...ALLOWED_IMAGE_EXTENSIONS,
        ...ALLOWED_AUDIO_EXTENSIONS,
        ...ALLOWED_VIDEO_EXTENSIONS,
        ...ALLOWED_DOCUMENT_EXTENSIONS
      ];
      if (allExts.includes(ext)) {
        if (ext === '.heic' || ext === '.heif') return '.jpg';
        return ext;
      }
    }
  }
  if (mimeType === 'application/pdf') return '.pdf';
  if (mimeType.includes('png')) return '.png';
  if (mimeType.includes('webp')) return '.webp';
  if (mimeType.includes('mp3') || mimeType.includes('mpeg')) return '.mp3';
  if (mimeType.includes('wav')) return '.wav';
  if (mimeType.includes('ogg')) return '.ogg';
  if (mimeType.includes('m4a')) return '.m4a';
  if (mimeType.includes('quicktime') || mimeType.includes('mov')) return '.mov';
  if (mimeType.includes('webm')) return '.webm';
  if (mimeType.includes('mp4')) return '.mp4';
  return '.jpg';
}

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    // 1. Authentication check - strictly server-enforced
    const session = await getSession();
    const userId = session?.id || session?.userId;
    if (!session || !userId) {
      return NextResponse.json(
        { error: 'Unauthorized: Authentication is required to upload assets.' },
        { status: 401 }
      );
    }

    let buffer: Buffer | null = null;
    let mimeType = 'image/jpeg';
    let originalName: string | undefined;
    let requestedBucket = 'profiles';
    let profileId: string | undefined;
    let companyId: string | undefined;
    let field: string | undefined;

    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const jsonBody = await request.json().catch(() => ({}));

      if (jsonBody.action === 'sign-video') {
        const reqBucket = jsonBody.bucket === 'backgrounds' || jsonBody.bucket === 'background'
          ? 'backgrounds'
          : 'media';
        const reqProfileId = typeof jsonBody.profileId === 'string' ? jsonBody.profileId : undefined;
        const reqCompanyId = typeof jsonBody.companyId === 'string' ? jsonBody.companyId : undefined;
        const reqName = typeof jsonBody.filename === 'string' ? jsonBody.filename : 'video.mp4';
        const reqMime = resolveUploadMimeType(jsonBody.mimeType, reqName);
        const reqSize = Number(jsonBody.size || 0);

        const isAllowedVideoExt = ALLOWED_VIDEO_EXTENSIONS.some((ext) => reqName.toLowerCase().endsWith(ext));
        const isVideoMime = ALLOWED_VIDEO_MIMES.some((m) => reqMime === m) || reqMime.startsWith('video/');
        if (!isVideoMime && !isAllowedVideoExt) {
          return NextResponse.json(
            { error: 'Unsupported video format. Please upload MP4, WebM, or MOV.' },
            { status: 400 }
          );
        }
        if (!Number.isFinite(reqSize) || reqSize <= 0) {
          return NextResponse.json(
            { error: 'Invalid video file size.' },
            { status: 400 }
          );
        }
        if (reqSize > MAX_VIDEO_SIZE) {
          return NextResponse.json(
            { error: 'Video file size exceeds the 25MB limit.' },
            { status: 400 }
          );
        }

        if (reqProfileId) {
          const existingProfile = await getProfileByIdOrSlug(reqProfileId);
          if (existingProfile && existingProfile.userId && existingProfile.userId !== userId) {
            let hasAccess = false;
            if (existingProfile.companyId) {
              const compMember = await getCompanyMemberByUser(existingProfile.companyId, userId);
              if (compMember && (compMember.role === 'OWNER' || compMember.role === 'ADMIN')) {
                hasAccess = true;
              }
            }
            if (!hasAccess) {
              return NextResponse.json(
                { error: 'Forbidden: You do not have permission to modify this profile.' },
                { status: 403 }
              );
            }
          }
        }
        if (reqCompanyId) {
          const company = await getCompanyById(reqCompanyId);
          if (company && company.ownerUserId !== userId) {
            const compMember = await getCompanyMemberByUser(reqCompanyId, userId);
            if (!compMember || (compMember.role !== 'OWNER' && compMember.role !== 'ADMIN')) {
              return NextResponse.json(
                { error: 'Forbidden: You do not have admin permissions for this company.' },
                { status: 403 }
              );
            }
          }
        }

        const ext = getExtension(reqMime, reqName);
        const safeExt = ALLOWED_VIDEO_EXTENSIONS.includes(ext) ? ext : '.mp4';
        const signedFilename = `${reqBucket}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}${safeExt}`;
        const signed = createSignedCloudinaryVideoUploadParams({
          folder: `users/${userId}/${reqBucket}`,
          filename: signedFilename
        });

        if (!signed.success || !signed.uploadUrl || !signed.params) {
          return NextResponse.json(
            { error: signed.error || 'Cloudinary storage is not configured for video uploads.' },
            { status: 500 }
          );
        }

        return NextResponse.json({
          success: true,
          signed: true,
          uploadUrl: signed.uploadUrl,
          params: signed.params,
          mimeType: reqMime
        }, { status: 200 });
      }

      const rawData = jsonBody.file || jsonBody.image || jsonBody.dataUrl || jsonBody.avatar || jsonBody.cover;
      const jBucket = jsonBody.bucket || jsonBody.category || jsonBody.type;
      if (jBucket === 'links' || jBucket === 'link' || jBucket === 'social') {
        requestedBucket = 'links';
      } else if (jBucket === 'avatars' || jBucket === 'avatar') {
        requestedBucket = 'avatars';
      } else if (jBucket === 'media' || jBucket === 'video' || jBucket === 'audio' || jBucket === 'intro') {
        requestedBucket = 'media';
      } else if (jBucket === 'backgrounds' || jBucket === 'background') {
        requestedBucket = 'backgrounds';
      } else if (jBucket === 'documents' || jBucket === 'document' || jBucket === 'resume' || jBucket === 'cv') {
        requestedBucket = 'documents';
      }

      profileId = jsonBody.profileId;
      companyId = jsonBody.companyId;
      field = jsonBody.field;

      if (!rawData || typeof rawData !== 'string') {
        return NextResponse.json(
          { error: 'No image data provided.' },
          { status: 400 }
        );
      }

      // If already a remote CDN URL, do not re-upload unless requested
      if (rawData.startsWith('http://') || rawData.startsWith('https://')) {
        return NextResponse.json({ success: true, url: rawData, storage: 'remote' });
      }

      if (rawData.startsWith('data:')) {
        const matches = rawData.match(/^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/);
        if (matches && matches[2]) {
          mimeType = (matches[1] || 'image/jpeg').split(';')[0].trim().toLowerCase() || 'image/jpeg';
          buffer = Buffer.from(matches[2], 'base64');
        } else {
          return NextResponse.json(
            { error: 'Invalid data URI image payload.' },
            { status: 400 }
          );
        }
      } else {
        buffer = Buffer.from(rawData, 'base64');
      }
    } else {
      // Parse multipart form data
      let formData: FormData;
      try {
        formData = await request.formData();
      } catch {
        return NextResponse.json(
          { error: 'Invalid form data. Please upload a valid image file.' },
          { status: 400 }
        );
      }

      const formBucket = (formData.get('bucket') || formData.get('category') || formData.get('type')) as string | null;
      if (formBucket === 'links' || formBucket === 'link' || formBucket === 'social') {
        requestedBucket = 'links';
      } else if (formBucket === 'avatars' || formBucket === 'avatar') {
        requestedBucket = 'avatars';
      } else if (formBucket === 'media' || formBucket === 'video' || formBucket === 'audio' || formBucket === 'intro') {
        requestedBucket = 'media';
      } else if (formBucket === 'backgrounds' || formBucket === 'background') {
        requestedBucket = 'backgrounds';
      } else if (formBucket === 'documents' || formBucket === 'document' || formBucket === 'resume' || formBucket === 'cv') {
        requestedBucket = 'documents';
      }

      profileId = (formData.get('profileId') as string) || undefined;
      companyId = (formData.get('companyId') as string) || undefined;
      field = (formData.get('field') as string) || undefined;

      if (field === 'introductionMedia') {
        requestedBucket = 'media';
      } else if (field === 'customBackgroundImage' || field === 'customBackgroundVideo') {
        requestedBucket = 'backgrounds';
      } else if (field === 'resumeUrl') {
        requestedBucket = 'documents';
      }

      const file = (formData.get('file') || formData.get('image') || formData.get('avatar') || formData.get('media')) as File | string | null;

      if (!file) {
        return NextResponse.json(
          { error: 'No file provided.' },
          { status: 400 }
        );
      }

      if (typeof file === 'string') {
        if (file.startsWith('http://') || file.startsWith('https://')) {
          return NextResponse.json({ success: true, url: file, storage: 'remote' });
        }
        return NextResponse.json(
          { error: 'Invalid media format.' },
          { status: 400 }
        );
      }

      mimeType = resolveUploadMimeType(file.type, file.name);
      originalName = file.name;

      const isAllowedVideoFileExt = originalName
        ? ALLOWED_VIDEO_EXTENSIONS.some((ext) => originalName!.toLowerCase().endsWith(ext))
        : false;
      const isAudio = ALLOWED_AUDIO_MIMES.some(prefix => mimeType.startsWith(prefix));
      const isVideo =
        ALLOWED_VIDEO_MIMES.some(prefix => mimeType.toLowerCase().startsWith(prefix)) ||
        (mimeType === 'application/octet-stream' && isAllowedVideoFileExt);
      const isDoc = ALLOWED_DOCUMENT_MIMES.some(prefix => mimeType.toLowerCase() === prefix);
      const maxAllowedSize = isVideo ? MAX_VIDEO_SIZE : isDoc ? MAX_DOCUMENT_SIZE : isAudio ? MAX_AUDIO_SIZE : MAX_IMAGE_SIZE;
      const sizeLabel = isVideo ? '25MB' : (isAudio || isDoc) ? '10MB' : '5MB';

      if (file.size > maxAllowedSize) {
        return NextResponse.json(
          { error: `File size exceeds the ${sizeLabel} limit.` },
          { status: 400 }
        );
      }

      const bytes = await file.arrayBuffer();
      buffer = Buffer.from(bytes);
    }

    if (!buffer || buffer.length === 0) {
      return NextResponse.json(
        { error: 'Empty file received.' },
        { status: 400 }
      );
    }

    const normalizedMime = resolveUploadMimeType(mimeType, originalName);
    mimeType = normalizedMime;

    const isImage = ALLOWED_IMAGE_MIMES.some(prefix => mimeType.toLowerCase().startsWith(prefix));
    const isAudio = ALLOWED_AUDIO_MIMES.some(prefix => mimeType.toLowerCase().startsWith(prefix));
    const isVideo = ALLOWED_VIDEO_MIMES.some(prefix => mimeType.toLowerCase().startsWith(prefix));
    const isDoc = ALLOWED_DOCUMENT_MIMES.some(prefix => mimeType.toLowerCase() === prefix);
    const maxAllowedSize = isVideo ? MAX_VIDEO_SIZE : isDoc ? MAX_DOCUMENT_SIZE : isAudio ? MAX_AUDIO_SIZE : MAX_IMAGE_SIZE;
    const sizeLabel = isVideo ? '25MB' : (isAudio || isDoc) ? '10MB' : '5MB';

    if (buffer.length > maxAllowedSize) {
      return NextResponse.json(
        { error: `File size exceeds the ${sizeLabel} limit.` },
        { status: 400 }
      );
    }

    const isAllowedExt = originalName ? [
      ...ALLOWED_IMAGE_EXTENSIONS,
      ...ALLOWED_AUDIO_EXTENSIONS,
      ...ALLOWED_VIDEO_EXTENSIONS,
      ...ALLOWED_DOCUMENT_EXTENSIONS
    ].some(ext => originalName.toLowerCase().endsWith(ext)) : false;

    if (!isImage && !isAudio && !isVideo && !isDoc && !isAllowedExt) {
      return NextResponse.json(
        { error: 'Invalid file type. Supported formats: JPG, PNG, WebP, MP3, WAV, OGG, M4A, MP4, WebM, MOV, PDF.' },
        { status: 400 }
      );
    }

    if (!hasValidMediaSignature(buffer, mimeType)) {
      return NextResponse.json(
        { error: 'The uploaded file does not have a valid image or media signature.' },
        { status: 400 }
      );
    }

    // 2. Ownership & Authorization checks
    if (profileId) {
      const existingProfile = await getProfileByIdOrSlug(profileId);
      if (existingProfile && existingProfile.userId && existingProfile.userId !== userId) {
        // If not the owner, check if caller is an admin/owner of the profile's company
        let hasAccess = false;
        if (existingProfile.companyId) {
          const compMember = await getCompanyMemberByUser(existingProfile.companyId, userId);
          if (compMember && (compMember.role === 'OWNER' || compMember.role === 'ADMIN')) {
            hasAccess = true;
          }
        }
        if (!hasAccess) {
          return NextResponse.json(
            { error: 'Forbidden: You do not have permission to modify this profile.' },
            { status: 403 }
          );
        }
      }
    }

    if (companyId) {
      const company = await getCompanyById(companyId);
      if (company && company.ownerUserId !== userId) {
        const compMember = await getCompanyMemberByUser(companyId, userId);
        if (!compMember || (compMember.role !== 'OWNER' && compMember.role !== 'ADMIN')) {
          return NextResponse.json(
            { error: 'Forbidden: You do not have admin permissions for this company.' },
            { status: 403 }
          );
        }
      }
    }

    // 3. Upload strictly to Cloudinary (No fallback to local disk or data URLs)
    // Namespace storage keys by user: avtive/users/${userId}/${requestedBucket}
    const ext = getExtension(mimeType, originalName);
    const filename = `${requestedBucket}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}${ext}`;
    const userFolder = `users/${userId}/${requestedBucket}`;

    const uploadResult = await uploadToCloudinary(buffer, filename, mimeType, userFolder);

    if (!uploadResult.success || !uploadResult.url) {
      return NextResponse.json(
        { error: uploadResult.error || 'Failed to upload image to Cloudinary storage.' },
        { status: 400 }
      );
    }

    // 4. If target field was supplied with profileId or companyId, persist to MongoDB immediately
    if (profileId && field && (field === 'avatar' || field === 'coverImage')) {
      const persisted = await updateProfile(
        profileId,
        {
          [field]: uploadResult.url,
          [`${field}PublicId`]: uploadResult.publicId
        },
        userId,
        session.email
      );
      if (!persisted.success) {
        return NextResponse.json(
          { error: persisted.error || 'Image uploaded but could not be saved to the profile.' },
          { status: persisted.status || 500 }
        );
      }
    }

    if (profileId && field === 'introductionMedia') {
      const isAudioMedia = ALLOWED_AUDIO_MIMES.some(prefix => mimeType.toLowerCase().startsWith(prefix));
      const mediaType = isAudioMedia ? 'voice' : 'video';
      const persisted = await updateProfile(
        profileId,
        {
          introductionMedia: {
            type: mediaType,
            url: uploadResult.url,
            provider: 'upload',
            publicId: uploadResult.publicId,
            title: isAudioMedia ? 'Voice Introduction' : 'Video Introduction',
            duration: 0,
            embedUrl: '',
            thumbnailUrl: '',
            createdAt: new Date().toISOString()
          }
        },
        userId,
        session.email
      );
      if (!persisted.success) {
        return NextResponse.json(
          { error: persisted.error || 'Media uploaded but could not be saved to profile.' },
          { status: persisted.status || 500 }
        );
      }
    }

    if (companyId && field && (field === 'logo' || field === 'cover')) {
      const compUpdate: Record<string, string | undefined> = {};
      if (field === 'logo') {
        compUpdate.logoUrl = uploadResult.url;
        compUpdate.logoPublicId = uploadResult.publicId;
      } else {
        compUpdate.coverUrl = uploadResult.url;
        compUpdate.coverPublicId = uploadResult.publicId;
      }
      await updateCompany(companyId, compUpdate, userId).catch(err => {
        console.error('Failed to update company image in MongoDB:', err);
      });
    }

    return NextResponse.json({
      success: true,
      url: uploadResult.url,
      publicId: uploadResult.publicId,
      filename: uploadResult.filename || filename,
      bucket: uploadResult.bucket || requestedBucket,
      storage: 'cloudinary',
      size: uploadResult.size || buffer.length,
      mimeType: uploadResult.mimeType || mimeType
    });

  } catch (error: any) {
    console.error('Upload Route Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Server error during upload.' },
      { status: 500 }
    );
  }
}
