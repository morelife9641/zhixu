import COS from 'cos-nodejs-sdk-v5';
import { Client as OcrClient } from 'tencentcloud-sdk-nodejs/tencentcloud/services/ocr/v20181119/ocr_client';

const secretId = () => process.env.TENCENT_SECRET_ID?.trim();
const secretKey = () => process.env.TENCENT_SECRET_KEY?.trim();

export function isTencentCloudConfigured() {
  return Boolean(secretId() && secretKey());
}

export function getCosConfig() {
  const id = secretId();
  const key = secretKey();
  const bucket = process.env.TENCENT_COS_BUCKET?.trim();
  const region = process.env.TENCENT_COS_REGION?.trim();
  if (!id || !key || !bucket || !region) return null;
  return { id, key, bucket, region };
}

export function createCosClient() {
  const config = getCosConfig();
  if (!config) return null;
  return {
    client: new COS({ SecretId: config.id, SecretKey: config.key }),
    bucket: config.bucket,
    region: config.region,
  };
}

export function createOcrClient() {
  const id = secretId();
  const key = secretKey();
  const region = process.env.TENCENT_OCR_REGION?.trim() || process.env.TENCENT_COS_REGION?.trim() || 'ap-guangzhou';
  if (!id || !key) return null;
  return new OcrClient({
    credential: { secretId: id, secretKey: key },
    region,
  });
}

export function getSignedCosUrl(client: COS, bucket: string, region: string, key: string, expires = 3600) {
  return client.getObjectUrl({ Bucket: bucket, Region: region, Key: key, Sign: true, Expires: expires, Protocol: 'https:' });
}
