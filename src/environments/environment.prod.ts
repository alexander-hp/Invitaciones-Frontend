import { productionConfig } from './runtime-config';

export const environment = {
  production: true,
  ...productionConfig()
};
