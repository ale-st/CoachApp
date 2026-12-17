import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { loadConfig } from "../config";

export const S3_PREFIX = "s3://";

let cachedClient: S3Client | null = null;
let cachedKey = "";

function getAwsContext(): { client: S3Client; bucket: string } | null {
  const { aws } = loadConfig();
  if (!aws || !aws.bucket) return null;

  const cacheSignature = `${aws.region}|${aws.bucket}|${aws.accessKeyId ?? "iam-role"}|${aws.sessionToken ?? ""}`;
  if (!cachedClient || cachedKey !== cacheSignature) {
    cachedClient = new S3Client({
      region: aws.region,
      ...(aws.accessKeyId && aws.secretAccessKey
        ? {
            credentials: {
              accessKeyId: aws.accessKeyId,
              secretAccessKey: aws.secretAccessKey,
              ...(aws.sessionToken ? { sessionToken: aws.sessionToken } : {}),
            },
          }
        : {}),
    });
    cachedKey = cacheSignature;
  }

  return { client: cachedClient, bucket: aws.bucket };
}

export function isS3Configured(): boolean {
  return Boolean(loadConfig().aws?.bucket);
}

function getExtensionFromMime(mime: string): string {
  switch (mime) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "jpg";
  }
}

export async function uploadProfilePhoto(
  userId: string,
  file: Express.Multer.File
): Promise<string> {
  const ctx = getAwsContext();
  if (!ctx) {
    throw new Error("AWS S3 não configurado.");
  }

  const ext = getExtensionFromMime(file.mimetype);
  const key = `perfis/${userId}-${Date.now()}.${ext}`;

  await ctx.client.send(
    new PutObjectCommand({
      Bucket: ctx.bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
    })
  );

  return `${S3_PREFIX}${key}`;
}

export async function deleteProfilePhotoByStoredValue(
  storedValue: string | null | undefined
): Promise<void> {
  if (!storedValue || !storedValue.startsWith(S3_PREFIX)) return;
  const ctx = getAwsContext();
  if (!ctx) return;

  const key = storedValue.slice(S3_PREFIX.length);
  if (!key) return;

  try {
    await ctx.client.send(
      new DeleteObjectCommand({
        Bucket: ctx.bucket,
        Key: key,
      })
    );
  } catch (err) {
    console.warn("Aviso ao remover foto antiga no S3:", err);
  }
}

export async function resolveProfilePhotoUrl(
  storedValue: string | null | undefined
): Promise<string | null> {
  if (!storedValue) return null;
  if (!storedValue.startsWith(S3_PREFIX)) return storedValue;

  const ctx = getAwsContext();
  if (!ctx) return null;

  const key = storedValue.slice(S3_PREFIX.length);
  if (!key) return null;

  try {
    return await getSignedUrl(
      ctx.client,
      new GetObjectCommand({
        Bucket: ctx.bucket,
        Key: key,
      }),
      { expiresIn: 3600 }
    );
  } catch (err) {
    console.warn("Aviso ao assinar URL de foto no S3:", err);
    return null;
  }
}

export async function withResolvedPhoto<
  T extends { foto_perfil: string | null },
>(user: T): Promise<T> {
  const resolved = await resolveProfilePhotoUrl(user.foto_perfil);
  return {
    ...user,
    foto_perfil: resolved,
  };
}

export async function withResolvedPhotos<
  T extends { foto_perfil: string | null },
>(users: T[]): Promise<T[]> {
  return Promise.all(users.map((u) => withResolvedPhoto(u)));
}
