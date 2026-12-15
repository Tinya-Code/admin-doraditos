import type { AuthSchema } from '@tinya-code/gas-admin-ui';

export const authSchema: AuthSchema = {
  providers: ['password'],
  loginFields: [
    { key: 'email', type: 'email', required: true },
    { key: 'password', type: 'password', required: true },
  ],
  redirectAfterLogin: '/dashboard',
  rememberMe: false,
};
