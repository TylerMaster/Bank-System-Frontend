export type UserRole = 'ADMIN' | 'CUSTOMER';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  customerId: number;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  token: string;
}
