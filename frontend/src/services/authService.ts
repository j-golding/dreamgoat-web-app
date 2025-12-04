import {
  CognitoUserPool,
  CognitoUser,
  AuthenticationDetails,
  CognitoUserSession,
  CognitoUserAttribute,
} from 'amazon-cognito-identity-js';
import { User } from '../types/auth';
import { useAuthStore } from '../state/authStore';

// Cognito configuration from environment variables
const poolData = {
  UserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID || '',
  ClientId: import.meta.env.VITE_COGNITO_CLIENT_ID || '',
};

const userPool = new CognitoUserPool(poolData);

export class AuthService {
  /**
   * Sign in with Google OAuth via Cognito Hosted UI
   */
  static async signInWithGoogle(): Promise<User | null> {
    const cognitoDomain = import.meta.env.VITE_COGNITO_DOMAIN;
    const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID;
    const redirectUri = `${window.location.origin}/auth/callback`;

    // Redirect to Cognito Hosted UI for Google OAuth
    const authUrl = `https://${cognitoDomain}.auth.us-east-1.amazoncognito.com/oauth2/authorize?` +
      `response_type=code&` +
      `client_id=${clientId}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `identity_provider=Google&` +
      `scope=email+openid+profile`;

    window.location.href = authUrl;
    return null; // Redirecting, so return null
  }

  /**
   * Handle OAuth callback and exchange code for tokens
   */
  static async handleOAuthCallback(code: string): Promise<User | null> {
    try {
      const cognitoDomain = import.meta.env.VITE_COGNITO_DOMAIN;
      const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID;
      const redirectUri = `${window.location.origin}/auth/callback`;

      // Exchange authorization code for tokens
      const response = await fetch(
        `https://${cognitoDomain}.auth.us-east-1.amazoncognito.com/oauth2/token`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            client_id: clientId,
            code: code,
            redirect_uri: redirectUri,
          }),
        }
      );

      if (!response.ok) {
        throw new Error('Failed to exchange code for tokens');
      }

      const tokens = await response.json();

      // Decode ID token to get user info
      const idToken = tokens.id_token;
      const payload = JSON.parse(atob(idToken.split('.')[1]));

      // Create user object from token payload
      const user: User = {
        id: payload.sub,
        email: payload.email,
        name: payload.name || payload.email.split('@')[0],
        family_group_id: payload['custom:family_group_id'],
        is_family_owner: payload['custom:is_family_owner'] === 'true',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      // Store tokens in localStorage
      localStorage.setItem('id_token', idToken);
      localStorage.setItem('access_token', tokens.access_token);
      localStorage.setItem('refresh_token', tokens.refresh_token);

      // Update auth store
      useAuthStore.getState().setUser(user);

      return user;
    } catch (error) {
      console.error('OAuth callback error:', error);
      throw error;
    }
  }

  /**
   * Demo sign in (for development/testing)
   * Creates a mock user without actual Cognito authentication
   */
  static async signInDemo(): Promise<User> {
    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const demoUser: User = {
      id: 'demo-user-id',
      email: 'demo@dreamgoat.com',
      name: 'Demo User',
      family_group_id: undefined, // No family, will prompt setup
      is_family_owner: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Update auth store
    useAuthStore.getState().setUser(demoUser);

    return demoUser;
  }

  /**
   * Sign out user
   */
  static async signOut(): Promise<void> {
    const cognitoUser = userPool.getCurrentUser();

    if (cognitoUser) {
      cognitoUser.signOut();
    }

    // Clear tokens
    localStorage.removeItem('id_token');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');

    // Clear auth store
    useAuthStore.getState().signOut();
  }

  /**
   * Get current user session
   */
  static async getCurrentSession(): Promise<CognitoUserSession | null> {
    const cognitoUser = userPool.getCurrentUser();

    if (!cognitoUser) {
      return null;
    }

    return new Promise((resolve, reject) => {
      cognitoUser.getSession(
        (err: Error | null, session: CognitoUserSession | null) => {
          if (err) {
            reject(err);
          } else {
            resolve(session);
          }
        }
      );
    });
  }

  /**
   * Refresh tokens
   */
  static async refreshSession(): Promise<void> {
    try {
      const session = await this.getCurrentSession();
      if (session && session.isValid()) {
        // Session is still valid
        return;
      }

      // If session is invalid, sign out
      await this.signOut();
    } catch (error) {
      console.error('Failed to refresh session:', error);
      await this.signOut();
    }
  }

  /**
   * Restore session on app load
   */
  static async restoreSession(): Promise<User | null> {
    try {
      const idToken = localStorage.getItem('id_token');

      if (!idToken) {
        return null;
      }

      // Decode token to check expiration
      const payload = JSON.parse(atob(idToken.split('.')[1]));
      const exp = payload.exp * 1000; // Convert to milliseconds

      if (Date.now() >= exp) {
        // Token expired, sign out
        await this.signOut();
        return null;
      }

      // Token is valid, restore user
      const user: User = {
        id: payload.sub,
        email: payload.email,
        name: payload.name || payload.email.split('@')[0],
        family_group_id: payload['custom:family_group_id'],
        is_family_owner: payload['custom:is_family_owner'] === 'true',
        created_at: payload.auth_time ? new Date(payload.auth_time * 1000).toISOString() : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      useAuthStore.getState().setUser(user);
      return user;
    } catch (error) {
      console.error('Failed to restore session:', error);
      await this.signOut();
      return null;
    }
  }
}
