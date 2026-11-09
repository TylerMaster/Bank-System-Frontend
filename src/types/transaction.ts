export type TransactionType = 'Deposit' | 'Withdraw' | 'Transfer';

export interface AccountEntry {
  transactionId: number;
  transactionType: TransactionType;
  createdAt: string;
  amount: number;
}
