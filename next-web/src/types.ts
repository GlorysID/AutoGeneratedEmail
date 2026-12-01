export interface TempEmail {
  address: string;
  login: string;
  domain: string;
  createdAt: number;
  accountId: string;
  token: string;
}

export interface EmailAttachment {
  id: string;
  filename: string;
  size: number;
  contentType: string;
}

export interface EmailMessage {
  id: string;
  from: string;
  subject: string;
  date: string;
  textBody?: string;
  htmlBody?: string;
  attachments?: EmailAttachment[];
}

export interface SmsCountry {
  code: string;
  name: string;
  flag: string;
  numberCount: number;
  slug: string;
}

export interface TempPhoneNumber {
  number: string;
  country: string;
  countryCode: string;
  slug: string;
}

export interface SmsMessage {
  from: string;
  body: string;
  receivedAt: string;
  otpCode?: string;
}
