import { randomBytes } from 'crypto';

const localJwtSecret = randomBytes(32).toString('hex');
let warnedAboutLocalSecret = false;

export const getJwtSecret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured in production.');
  }
  if (!warnedAboutLocalSecret) {
    console.warn('JWT_SECRET is unset. Using a temporary development secret; tokens expire when the server restarts.');
    warnedAboutLocalSecret = true;
  }
  return localJwtSecret;
};
