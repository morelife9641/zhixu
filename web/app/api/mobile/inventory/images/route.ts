import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { getMobileIdentity } from '@/lib/auth/mobile';
import { isUploadedFile } from '@/lib/http/upload-file';
import { createCosClient, getSignedCosUrl } from '@/lib/integrations/tencent-cloud';
import { canOperateInventory } from '@/lib/audit/mobile';

const extensionByType: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const identity = await getMobileIdentity(request);
  if (!identity) return Response.json({ error: '登录已过期，请重新登录' }, { status: 401 });
  if (!canOperateInventory(identity.role)) return Response.json({ error: '你没有上传商品图片的权限' }, { status: 403 });

  const formData = await request.formData();
  const file = formData.get('file');
  if (!isUploadedFile(file) || !extensionByType[file.type]) {
    return Response.json({ error: '仅支持 JPG、PNG 或 WebP 图片' }, { status: 400 });
  }
  if (file.size > 3 * 1024 * 1024) return Response.json({ error: '单张图片不能超过 3MB' }, { status: 400 });

  const extension = extensionByType[file.type];
  const filename = `${randomUUID()}.${extension}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const cos = createCosClient();

  if (cos) {
    const objectKey = `teams/${identity.team.id}/inventory/${filename}`;
    try {
      await cos.client.putObject({
        Bucket: cos.bucket,
        Region: cos.region,
        Key: objectKey,
        Body: buffer,
        ContentType: file.type,
        ACL: 'private',
      });
      return Response.json({
        url: getSignedCosUrl(cos.client, cos.bucket, cos.region, objectKey),
        objectKey,
        storage: 'cos',
      }, { status: 201 });
    } catch (error) {
      console.error('[inventory/images] COS upload failed', error);
      return Response.json({ error: '图片上传到云存储失败，请检查 COS 配置' }, { status: 502 });
    }
  }

  const relativeDirectory = path.join('uploads', 'inventory', String(identity.team.id));
  const directory = path.join(process.cwd(), 'public', relativeDirectory);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), buffer);
  return Response.json({ url: `${new URL(request.url).origin}/${relativeDirectory}/${filename}`, storage: 'local' }, { status: 201 });
}
