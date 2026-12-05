import { readMailConfig } from './mail';
import { env } from './testing';

const settings = {
  SMTP_HOSTNAME: 'smtp.mail.example',
  SMTP_PORT: '465',
  SMTP_USERNAME: 'user',
  SMTP_PASSWORD: 'pass',
  REPORT_EMAIL_FROM: 'reports@funkfinger.example',
  REPORT_EMAIL_TO: 'me@funkfinger.example',
};

describe('readMailConfig', () => {
  it('reads the six settings, the port as a number', () => {
    expect(readMailConfig(env(settings))).toEqual({
      hostname: 'smtp.mail.example',
      port: 465,
      username: 'user',
      password: 'pass',
      from: 'reports@funkfinger.example',
      to: 'me@funkfinger.example',
    });
  });

  it.each(Object.keys(settings))('is nothing without %s', (missing) => {
    expect(readMailConfig(env({ ...settings, [missing]: undefined }))).toBeNull();
  });

  it('is nothing when the port is not a number', () => {
    expect(readMailConfig(env({ ...settings, SMTP_PORT: 'ssl' }))).toBeNull();
  });
});
