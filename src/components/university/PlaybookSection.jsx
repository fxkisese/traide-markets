import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/api/entities';
import { Plus, FileText, Edit2, Trash2 } from 'lucide-react';

export default function PlaybookSection() {
  const [showForm, setShowForm] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [formData, setFormData] = useState({ title: '', content: '', category: 'strategy' });
  const queryClient = useQueryClient();

  const { data: playbook = [] } = useQuery({
    queryKey: ['playbook-notes'],
    queryFn: () => entities.Note.filter({ tags: { $contains: 'playbook' } }),
    initialData: [],
  });

  const createMutation = useMutation({
    mutationFn: (data) => entities.Note.create({
      ...data,
      tags: ['playbook', data.category],
      type: 'text',
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playbook-notes'] });
      setShowForm(false);
      setFormData({ title: '', content: '', category: 'strategy' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => entities.Note.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['playbook-notes'] });
      setEditingNote(null);
      setShowForm(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Note.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['playbook-notes'] }),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editingNote) {
      updateMutation.mutate({ id: editingNote.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const CATEGORIES = [
    { id: 'strategy', label: 'Strategy Rules', color: 'blue' },
    { id: 'checklist', label: 'Pre-Trade Checklist', color: 'emerald' },
    { id: 'psychology', label: 'Psychology Rules', color: 'purple' },
    { id: 'risk', label: 'Risk Rules', color: 'amber' },
    { id: 'notes', label: 'General Notes', color: 'slate' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[10px] text-slate-600">Your personal trading rules, strategies, and checklists</p>
        <button onClick={() => { setShowForm(true); setEditingNote(null); setFormData({ title: '', content: '', category: 'strategy' }); }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-[10px] rounded-sm transition-all">
          <Plus className="w-3 h-3" />
          New Entry
        </button>
      </div>

      {showForm && (
        <div className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-[9px] text-slate-600 uppercase tracking-widest mb-1 block">Category</label>
              <select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 text-white text-xs rounded-sm">
                {CATEGORIES.map(c => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[9px] text-slate-600 uppercase tracking-widest mb-1 block">Title</label>
              <input value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 text-white text-xs rounded-sm"
                placeholder="e.g., Supply Zone Entry Rules" required />
            </div>
            <div>
              <label className="text-[9px] text-slate-600 uppercase tracking-widest mb-1 block">Content</label>
              <textarea value={formData.content} onChange={e => setFormData({ ...formData, content: e.target.value })}
                rows={6}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 text-white text-xs rounded-sm resize-none"
                placeholder="Write your rules, notes, or checklist items..." required />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded-sm transition-all">
                {editingNote ? 'Update' : 'Save'}
              </button>
              <button type="button" onClick={() => { setShowForm(false); setEditingNote(null); }}
                className="px-4 py-2 border border-slate-800 text-slate-500 hover:text-slate-300 text-xs rounded-sm transition-all">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {playbook.map(note => {
          const category = CATEGORIES.find(c => c.id === note.tags?.find(t => t !== 'playbook')) || CATEGORIES[0];
          return (
            <div key={note.id} className="p-4 bg-[#0d1117] border border-slate-800/80 rounded-sm group">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-[8px] px-2 py-0.5 border rounded-sm border-${category.color}-800/40 bg-${category.color}-950/30 text-${category.color}-400`}>
                      {category.label}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-white">{note.title}</h3>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => { setEditingNote(note); setFormData({ title: note.title, content: note.content, category: note.tags?.find(t => t !== 'playbook') || 'strategy' }); setShowForm(true); }}
                    className="p-1.5 text-slate-600 hover:text-blue-400 transition-colors">
                    <Edit2 className="w-3 h-3" />
                  </button>
                  <button onClick={() => deleteMutation.mutate(note.id)}
                    className="p-1.5 text-slate-600 hover:text-rose-400 transition-colors">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <p className="text-[10px] text-slate-500 leading-relaxed whitespace-pre-wrap">{note.content}</p>
            </div>
          );
        })}
      </div>

      {playbook.length === 0 && !showForm && (
        <div className="py-12 text-center">
          <FileText className="w-8 h-8 text-slate-700 mx-auto mb-3" />
          <p className="text-xs text-slate-600 mb-3">Your playbook is empty</p>
          <p className="text-[10px] text-slate-700">Start building your personal trading rulebook</p>
        </div>
      )}
    </div>
  );
}