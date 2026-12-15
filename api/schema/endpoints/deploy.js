// schema/endpoints/deploy — Trigger a Vercel storefront rebuild via Deploy Hook.

REGISTRY.endpoints.deploy = {
  route: '/admin/deploy',
  method: 'POST',
  access: 'admin',
  limits: '10/min',
  handler: 'handleVercelDeploy',
  input: {
    force: { type: 'boolean', required: false },
  },
  output: {
    triggered: { type: 'boolean', required: true },
    status: { type: 'number', required: true },
    reason: { type: 'text', required: true },
    throttled: { type: 'boolean', required: true },
  },
  since: '1.0',
};
