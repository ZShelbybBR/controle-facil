import { usePrivacy } from '@/hooks/usePrivacy';
import { useState, useEffect } from 'react';
import { useCategories } from '@/hooks/useCategories';
import { useTransactions } from '@/hooks/useTransactions';
import { DEFAULT_CATEGORIES } from '@/lib/constants';
import { formatCurrency } from '@/lib/utils';
import type { Category } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Pencil, Trash2, Loader2, Plus } from 'lucide-react';

const EMOJI_OPTIONS = [
  '🍔', '🚗', '🏠', '💊', '📚', '🎮', '💰', '💻', '📌', '🛒',
  '🎬', '✈️', '🏋️', '🐕', '🎵', '💡', '🔧', '📱', '🐱', '🎨',
  '📈', '💳', '🎁', '☕', '🏥', '👶', '🧹', '🌍', '💼', '🎓',
];

const COLOR_OPTIONS = [
  '#22c55e', '#3b82f6', '#8b5cf6', '#ef4444',
  '#eab308', '#f97316', '#06b6d4', '#10b981',
  '#6366f1', '#6b7280', '#ec4899', '#14b8a6',
];

const DEFAULT_CATEGORY_NAMES: Set<string> = new Set(DEFAULT_CATEGORIES.map((c) => c.name));

function isDefaultCategory(name: string) {
  return DEFAULT_CATEGORY_NAMES.has(name);
}

export function CategoriesPage() {
  usePrivacy(); // re-render when the eye button hides/shows values
  const { categories, loading, error, fetchCategories, createCategory, updateCategory, deleteCategory } = useCategories();
  const { transactions, fetchTransactions } = useTransactions();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📌');
  const [color, setColor] = useState('#6b7280');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [isFixed, setIsFixed] = useState(false);
  const [dueDay, setDueDay] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchCategories();
    fetchTransactions({ period: 'month' });
  }, [fetchCategories, fetchTransactions]);

  function openCreate() {
    setEditingCategory(null);
    setName('');
    setIcon('📌');
    setColor('#6b7280');
    setType('expense');
    setMonthlyBudget('');
    setIsFixed(false);
    setDueDay('');
    setDialogOpen(true);
  }

  function openEdit(cat: Category) {
    setEditingCategory(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setType(cat.type);
    setMonthlyBudget(cat.monthly_budget ? String(cat.monthly_budget) : '');
    setIsFixed(cat.is_fixed_expense ?? false);
    setDueDay(cat.fixed_due_day ? String(cat.fixed_due_day) : '');
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const budgetValue = monthlyBudget ? parseFloat(monthlyBudget) : null;
      const dueDayValue = dueDay ? parseInt(dueDay, 10) : null;
      const payload = { name: name.trim(), icon, color, type, monthly_budget: budgetValue, is_fixed_expense: isFixed, fixed_due_day: dueDayValue };
      if (editingCategory) {
        await updateCategory(editingCategory.id, payload);
      } else {
        await createCategory({ user_id: '', ...payload });
      }
      setDialogOpen(false);
    } catch {
      // error handled in hook
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteCategory(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      // error handled in hook
    } finally {
      setSaving(false);
    }
  }

  // Calculate spent amount per category for current month
  const categorySpent: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.type === 'expense' && tx.category_id) {
      categorySpent[tx.category_id] = (categorySpent[tx.category_id] || 0) + tx.amount;
    }
  }

  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const incomeCategories = categories.filter((c) => c.type === 'income');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Categorias</h1>
          <p className="text-muted-foreground">Organize suas transações por categorias</p>
        </div>
        <Button onClick={openCreate} className="bg-indigo-600 hover:bg-indigo-700 gap-2">
          <Plus className="h-4 w-4" />
          Nova Categoria
        </Button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && categories.length === 0 && (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      )}

      {/* Despesas */}
      <section>
        <h2 className="text-lg font-semibold mb-3 text-red-600">💸 Despesas</h2>
        {expenseCategories.length === 0 && !loading ? (
          <p className="text-muted-foreground text-sm py-4">Nenhuma categoria de despesa criada.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {expenseCategories.map((cat) => (
              <CategoryCard key={cat.id} cat={cat} spent={categorySpent[cat.id] || 0} onEdit={openEdit} onDelete={setDeleteTarget} />
            ))}
          </div>
        )}
      </section>

      {/* Receitas */}
      <section>
        <h2 className="text-lg font-semibold mb-3 text-green-600">💰 Receitas</h2>
        {incomeCategories.length === 0 && !loading ? (
          <p className="text-muted-foreground text-sm py-4">Nenhuma categoria de receita criada.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {incomeCategories.map((cat) => (
              <CategoryCard key={cat.id} cat={cat} spent={categorySpent[cat.id] || 0} onEdit={openEdit} onDelete={setDeleteTarget} />
            ))}
          </div>
        )}
      </section>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCategory ? 'Editar Categoria' : 'Nova Categoria'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Preview */}
            <div className="flex justify-center">
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center text-4xl shadow-lg transition-all"
                style={{ backgroundColor: color + '22', border: `3px solid ${color}` }}
              >
                {icon}
              </div>
            </div>

            {/* Name */}
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                placeholder="Ex: Alimentação"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>

            {/* Type */}
            <div className="space-y-2">
              <Label>Tipo</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={type === 'expense' ? 'default' : 'outline'}
                  onClick={() => setType('expense')}
                  className={type === 'expense' ? 'bg-red-500 hover:bg-red-600' : ''}
                >
                  💸 Despesa
                </Button>
                <Button
                  type="button"
                  variant={type === 'income' ? 'default' : 'outline'}
                  onClick={() => setType('income')}
                  className={type === 'income' ? 'bg-green-500 hover:bg-green-600' : ''}
                >
                  💰 Receita
                </Button>
              </div>
            </div>

            {/* Monthly Budget (only for expense categories) */}
            {type === 'expense' && (
              <div className="space-y-2">
                <Label>Orçamento Mensal (opcional)</Label>
                <Input
                  type="number"
                  placeholder="Ex: 500.00"
                  value={monthlyBudget}
                  onChange={(e) => setMonthlyBudget(e.target.value)}
                  min="0"
                  step="0.01"
                />
                <p className="text-xs text-muted-foreground">Defina um limite mensal para esta categoria</p>
              </div>
            )}

            {/* Fixed Expense toggle (only for expense categories) */}
            {type === 'expense' && (
              <>
                <div className="flex items-center gap-3 py-1">
                  <button
                    type="button"
                    onClick={() => { setIsFixed(!isFixed); if (isFixed) setDueDay(''); }}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      isFixed ? 'bg-amber-500' : 'bg-muted'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      isFixed ? 'translate-x-6' : 'translate-x-1'
                    }`} />
                  </button>
                  <div>
                    <Label className="cursor-pointer">🔁 Despesa Fixa</Label>
                    <p className="text-xs text-muted-foreground">Essa despesa se repete todo mês</p>
                  </div>
                </div>

                {isFixed && (
                  <div className="space-y-2 pl-0">
                    <Label>Dia de Vencimento Mensal</Label>
                    <Input
                      type="number"
                      placeholder="Ex: 15"
                      value={dueDay}
                      onChange={(e) => setDueDay(e.target.value)}
                      min="1"
                      max="31"
                    />
                    <p className="text-xs text-muted-foreground">Todo dia {dueDay || 'X'} de cada mês</p>
                  </div>
                )}
              </>
            )}

            {/* Emoji Picker */}
            <div className="space-y-2">
              <Label>Ícone</Label>
              <div className="grid grid-cols-10 gap-1 max-h-32 overflow-y-auto">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setIcon(emoji)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg hover:bg-muted transition-colors ${
                      icon === emoji ? 'bg-indigo-100 ring-2 ring-indigo-500' : ''
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Picker */}
            <div className="space-y-2">
              <Label>Cor</Label>
              <div className="grid grid-cols-6 gap-2">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-9 h-9 rounded-full transition-all hover:scale-110 ${
                      color === c ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={!name.trim() || saving} className="bg-indigo-600 hover:bg-indigo-700">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingCategory ? 'Salvar' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Excluir Categoria</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">
            Tem certeza que deseja excluir <strong>{deleteTarget?.name}</strong>?
            {deleteTarget && isDefaultCategory(deleteTarget.name) && (
              <span className="block mt-1 text-amber-600 text-sm">
                ⚠️ Esta é uma categoria padrão. Será recriada na próxima vez.
              </span>
            )}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─── Category Card ─── */

function CategoryCard({
  cat,
  spent,
  onEdit,
  onDelete,
}: {
  cat: Category;
  spent: number;
  onEdit: (cat: Category) => void;
  onDelete: (cat: Category) => void;
}) {
  const isDefault = isDefaultCategory(cat.name);
  const budget = cat.monthly_budget;
  const hasBudget = budget && budget > 0;
  const percentage = hasBudget ? Math.min((spent / budget) * 100, 100) : 0;

  function getBudgetColor() {
    if (!hasBudget) return '#6b7280';
    if (percentage >= 90) return '#ef4444'; // red
    if (percentage >= 70) return '#eab308'; // yellow
    return '#22c55e'; // green
  }

  return (
    <Card className="group hover:shadow-lg transition-all duration-200 border-2 hover:border-indigo-200">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl shadow-sm"
              style={{ backgroundColor: cat.color + '22', border: `2px solid ${cat.color}44` }}
            >
              {cat.icon}
            </div>
            <div>
              <p className="font-semibold text-sm">{cat.name}</p>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-xs text-muted-foreground capitalize">
                  {cat.type === 'income' ? 'Receita' : 'Despesa'}
                </span>
              </div>
              {isDefault && (
                <Badge variant="secondary" className="mt-1 text-[10px]">
                  Padrão
                </Badge>
              )}
              {cat.is_fixed_expense && (
                <Badge variant="outline" className="mt-1 text-[10px] border-amber-300 text-amber-700 bg-amber-50 dark:border-amber-700 dark:text-amber-400 dark:bg-amber-950/30">
                  🔁 Fixa {cat.fixed_due_day ? `dia ${cat.fixed_due_day}` : ''}
                </Badge>
              )}
            </div>
          </div>

          <div className="flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity opacity-100">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => onEdit(cat)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
              onClick={() => onDelete(cat)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Budget Progress Bar */}
        {hasBudget && (
          <div className="mt-3 space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{formatCurrency(spent)} / {formatCurrency(budget)}</span>
              <span style={{ color: getBudgetColor() }}>{percentage.toFixed(0)}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${percentage}%`, backgroundColor: getBudgetColor() }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
