declare namespace NodeJS {
  interface ProcessEnv {
    SECRET_KEY: string;
    DATABASE_URL: string;
    USER_GMAIL: string;
    PASS_APP_GMAIL: string;
    API_URL: string;
  }
}
