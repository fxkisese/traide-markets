import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Plus, Trash2, Square } from 'lucide-react';

export default function ChecklistPage() {
  const [newItem, setNewItem] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('general');
  const queryClient = useQueryClient();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['checklist'],
    queryFn: () => entities.ChecklistItem.list('order'),
    initialData: []
  });

  const createItemMutation = useMutation({
    mutationFn: async (data) => {
      await entities.ChecklistItem.create(data);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['checklist'] });
      setNewItem('');
    }
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id) => {
      await entities.ChecklistItem.delete(id);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['checklist'] });
    }
  });

  /** @param {React.FormEvent} e */
  const handleAddItem = (e) => {
    e.preventDefault();
    if (!newItem.trim()) return;

    createItemMutation.mutate({
      label: newItem,
      category: selectedCategory,
      is_active: true,
      order: items.length
    });
  };

  const categories = [
    { value: 'supply_demand', label: 'Supply/Demand', color: 'bg-blue-500' },
    { value: 'risk_management', label: 'Risk Management', color: 'bg-emerald-500' },
    { value: 'psychology', label: 'Psychology', color: 'bg-purple-500' },
    { value: 'timing', label: 'Timing', color: 'bg-orange-500' },
    { value: 'general', label: 'General', color: 'bg-slate-500' }
  ];

  const itemsByCategory = categories.map(cat => ({
    ...cat,
    items: items.filter(item => item.category === cat.value && item.is_active)
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold text-white mb-2">Pre-Trade Checklist</h1>
        <p className="text-slate-400">Ensure you follow your trading rules before entering a position</p>
      </div>

      {/* Add New Item */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-white">Add Checklist Item</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddItem} className="flex gap-3">
            <div className="flex-1 flex gap-2">
              <Input
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                placeholder="e.g., Check supply/demand zone confluence"
                className="bg-slate-800 border-slate-700 text-white"
              />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white"
              >
                {categories.map(cat => (
                  <option key={cat.value} value={cat.value}>{cat.label}</option>
                ))}
              </select>
            </div>
            <Button type="submit">
              <Plus className="w-4 h-4 mr-2" />
              Add
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Checklist by Category */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {itemsByCategory.map(category => (
          <Card key={category.value} className="bg-slate-900 border-slate-800">
            <CardHeader>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${category.color}`} />
                <CardTitle className="text-white">{category.label}</CardTitle>
                <Badge variant="secondary" className="ml-auto">
                  {category.items.length}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {category.items.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-sm">
                  No items in this category
                </div>
              ) : (
                <div className="space-y-2">
                  {category.items.map(item => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg group hover:bg-slate-800 transition-colors"
                    >
                      <Square className="w-5 h-5 text-slate-600 flex-shrink-0" />
                      <span className="text-slate-300 flex-1">{item.label}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteItemMutation.mutate(item.id)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 p-0 text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Usage Note */}
      <Card className="bg-blue-500/10 border-blue-500/20">
        <CardContent className="p-4">
          <div className="text-sm text-blue-200">
            <strong>Tip:</strong> Review this checklist before entering each trade to maintain consistency and discipline in your trading approach.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}