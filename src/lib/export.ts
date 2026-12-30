import type { Transaction } from '@/types';

/**
 * Export transactions to CSV with BOM for Excel compatibility.
 * Supports date range and category filters.
 */
export function exportTransactionsToCSV(
  transactions: Transaction[],
  filename: string,
  options?: {
    dateFrom?: string;
    dateTo?: string;
    categoryId?: string;
  }
) {
  let filtered = [...transactions];

  // Apply date range filter
  if (options?.dateFrom) {
    filtered = filtered.filter((t) => t.date >= options.dateFrom!);
  }
  if (options?.dateTo) {
    filtered = filtered.filter((t) => t.date <= options.dateTo!);
  }

  // Apply category filter
  if (options?.categoryId) {
    filtered = filtered.filter((t) => t.category_id === options.categoryId);
  }

  // Sort by date descending
  filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (filtered.length === 0) {
    return;
  }

  // Build CSV headers
  const headers = ['Data', 'Descrição', 'Categoria', 'Valor', 'Tipo', 'Cartão/Conta'];

  // Build CSV rows
  const rows = filtered.map((t) => {
    const category = t.category;
    const wallet = t.wallet;

    const formatDate = (dateStr: string) => {
      const d = new Date(dateStr + 'T00:00:00');
      return d.toLocaleDateString('pt-BR');
    };

    const formatAmount = (amount: number) => {
      return amount.toFixed(2).replace('.', ',');
    };

    return [
      formatDate(t.date),
      t.description,
      category?.name ?? 'Sem categoria',
      formatAmount(t.amount),
      t.type === 'income' ? 'Entrada' : 'Saída',
      wallet?.name ?? '',
    ];
  });

  // Escape CSV values (handle commas, quotes, newlines)
  function escapeCSV(value: string | null): string {
    if (!value) return '';
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }

  // Build CSV content with UTF-8 BOM for Excel compatibility
  const csvRows = [
    headers.map(escapeCSV).join(','),
    ...rows.map((row) => row.map(escapeCSV).join(',')),
  ];

  const csvContent = csvRows.join('\n');
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  // Trigger download
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
