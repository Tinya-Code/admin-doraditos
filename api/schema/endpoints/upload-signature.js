// schema/endpoints/upload-signature — Two-step Cloudinary upload signature endpoint.

REGISTRY.endpoints.uploadSignature = {
  route: '/admin/upload-signature',
  method: 'POST',
  access: 'admin',
  limits: '30/min',
  handler: 'handleUploadSignature',
  input: {
    resource: { type: 'text', required: true, maxLength: 64 },
    field: { type: 'text', required: false, maxLength: 64 },
  },
  output: {
    cloud_name: { type: 'text', required: true },
    api_key: { type: 'text', required: true },
    timestamp: { type: 'number', required: true },
    signature: { type: 'text', required: true },
    folder: { type: 'text', required: true },
    allowed_formats: { type: 'text', required: true },
    upload_url: { type: 'url', required: true },
  },
  since: '1.0',
};
