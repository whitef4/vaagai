type GoogleIdCredentialResponse = {
  credential?: string
}

type GooglePromptMomentNotification = {
  isNotDisplayed?: () => boolean
  isSkippedMoment?: () => boolean
}

type GoogleTokenClientError = {
  type?: string
}

type GoogleTokenResponse = {
  access_token?: string
  error?: string
  error_description?: string
}

type GoogleTokenClient = {
  requestAccessToken: (options?: { prompt?: string }) => void
}

type GoogleAccountsId = {
  initialize: (config: {
    client_id: string
    use_fedcm_for_prompt?: boolean
    callback: (response: GoogleIdCredentialResponse) => void
  }) => void
  prompt: (listener?: (notification: GooglePromptMomentNotification) => void) => void
  cancel: () => void
}

type GoogleAccountsOauth2 = {
  initTokenClient: (config: {
    client_id: string
    scope: string
    callback: (response: GoogleTokenResponse) => void
    error_callback?: (error: GoogleTokenClientError) => void
  }) => GoogleTokenClient
}

type AppleSignInResponse = {
  authorization?: {
    id_token?: string
  }
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: GoogleAccountsId
        oauth2: GoogleAccountsOauth2
      }
    }
    AppleID?: {
      auth: {
        init: (config: {
          clientId: string
          scope: string
          redirectURI: string
          usePopup: boolean
        }) => void
        signIn: () => Promise<AppleSignInResponse>
      }
    }
  }
}

export {}
