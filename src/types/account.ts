export interface Account {
  id: number;
  accountNumber: string;
  balance: number;
  status: 'ACTIVE' | 'DISABLED';
  customerId: number;
}
