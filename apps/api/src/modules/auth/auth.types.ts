export interface AccessTokenPayload {
  sub: string;
  sid: string;
  type: "access";
}

export interface IssuedSession {
  token: string;
  sessionId: string;
  expiresAt: Date;
}
