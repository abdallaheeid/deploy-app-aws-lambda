import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import AWSXRay from 'aws-xray-sdk-core'
import { createLogger } from '../utils/logger.mjs'

const logger = createLogger('attachmentUtils')

const bucketName = process.env.ATTACHMENT_S3_BUCKET
const urlExpiration = parseInt(process.env.SIGNED_URL_EXPIRATION ?? '300', 10)

// Presigning happens locally and makes no AWS call, so it uses a plain client.
// Calls that reach S3 go through the X-Ray instrumented client.
const presignClient = new S3Client()
const s3Client = AWSXRay.captureAWSv3Client(new S3Client())

export function getAttachmentUrl(attachmentId) {
  return `https://${bucketName}.s3.amazonaws.com/${attachmentId}`
}

export async function getUploadUrl(attachmentId) {
  logger.info('Generating upload url', { bucketName, attachmentId })

  const command = new PutObjectCommand({ Bucket: bucketName, Key: attachmentId })
  return getSignedUrl(presignClient, command, { expiresIn: urlExpiration })
}

export async function deleteAttachment(attachmentId) {
  logger.info('Deleting attachment', { bucketName, attachmentId })

  await s3Client.send(
    new DeleteObjectCommand({ Bucket: bucketName, Key: attachmentId })
  )
}
