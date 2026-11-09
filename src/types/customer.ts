export interface AdminCustomer {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  status: 'ACTIVE' | 'DISABLED';
  role: 'ADMIN' | 'CUSTOMER';
}
