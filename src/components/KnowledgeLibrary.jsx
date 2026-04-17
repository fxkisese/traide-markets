import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { InvokeLLM } from '@/api/llm';
import { UploadFile } from '@/api/upload';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { 
  Upload, 
  FileText, 
  Image as ImageIcon, 
  FileUp, 
  X, 
  Plus, 
  Search,
  Tag,
  Trash2,
  Edit,
  Eye,
  Download,
  Sparkles,
  Filter,
  TrendingUp,
  Star
} from 'lucide-react';
import NoteRating from './knowledge/NoteRating';

export function KnowledgeLibrary() {
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [viewingNote, setViewingNote] = useState(null);
  const [editingNote, setEditingNote] = useState(null);
  const [searchFocused, setSearchFocused] = useState(false);
  
  const queryClient = useQueryClient();

  const { user: currentUser } = useAuth();
  // User is available from useAuth() hook

  // Fetch current user's notes only
  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes', currentUser?.email],
    queryFn: () => entities.Note.filter({ user_id: currentUser.id }, '-created_date'),
    enabled: !!currentUser,
    initialData: []
  });

  // Create note mutation
  const createNoteMutation = useMutation({
    mutationFn: (noteData) => entities.Note.create(noteData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setIsCreateModalOpen(false);
    }
  });

  // Update note mutation
  const updateNoteMutation = useMutation({
    mutationFn: ({ id, data }) => entities.Note.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setEditingNote(null);
    }
  });

  // Delete note mutation
  const deleteNoteMutation = useMutation({
    mutationFn: (id) => entities.Note.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setViewingNote(null);
    }
  });

  // Enhanced search with fuzzy matching
  const filteredNotes = notes.filter(n => {
    if (!search && !tagFilter) return true;
    
    const searchLower = search.toLowerCase();
    const titleMatch = n.title?.toLowerCase().includes(searchLower);
    const contentMatch = n.content?.toLowerCase().includes(searchLower);
    const tagMatch = n.tags?.some(t => t.toLowerCase().includes(searchLower));
    const keywordMatch = n.keywords?.some(k => k.toLowerCase().includes(searchLower));
    
    // Check if any word in search matches
    const searchWords = searchLower.split(' ').filter(w => w.length > 0);
    const wordMatch = searchWords.some(word => 
      n.title?.toLowerCase().includes(word) || 
      n.content?.toLowerCase().includes(word) ||
      n.tags?.some(t => t.toLowerCase().includes(word)) ||
      n.keywords?.some(k => k.toLowerCase().includes(word))
    );
    
    const matchesSearch = !search || titleMatch || contentMatch || tagMatch || keywordMatch || wordMatch;
    const matchesTag = !tagFilter || n.tags?.includes(tagFilter);
    
    return matchesSearch && matchesTag;
  });

  // Get all unique tags
  const allTags = [...new Set(notes.flatMap(n => n.tags || []))];

  // Sort notes by rating and references
  const sortedNotes = [...filteredNotes].sort((a, b) => {
    const scoreA = (a.rating || 0) * 0.7 + (a.reference_count || 0) * 0.3;
    const scoreB = (b.rating || 0) * 0.7 + (b.reference_count || 0) * 0.3;
    return scoreB - scoreA;
  });

  // Top referenced notes
  const topReferenced = [...notes]
    .filter(n => (n.reference_count || 0) > 0)
    .sort((a, b) => (b.reference_count || 0) - (a.reference_count || 0))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-white flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl">
              <FileText className="w-6 h-6 text-white" />
            </div>
            Knowledge Library
          </h2>
          <p className="text-slate-400 mt-1">Store trading notes, strategies, and educational resources</p>
        </div>
        <Button 
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Note
        </Button>
      </div>

      {/* Top Referenced Notes */}
      {topReferenced.length > 0 && (
        <Card className="bg-gradient-to-br from-amber-900/20 to-slate-900 border-amber-800/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2 text-white">
              <TrendingUp className="w-5 h-5 text-amber-400" />
              Most Referenced Notes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {topReferenced.map(note => (
                <div
                  key={note.id}
                  onClick={() => setViewingNote(note)}
                  className="flex items-center justify-between p-3 bg-amber-500/5 rounded-lg border border-amber-500/20 hover:bg-amber-500/10 cursor-pointer transition-colors"
                >
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-white mb-1">{note.title}</div>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      <span>{note.reference_count} references</span>
                      {note.rating_count > 0 && (
                        <span className="flex items-center gap-1">
                          <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                          {note.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                  <Badge className="bg-amber-500/20 text-amber-400 text-xs">
                    Top {topReferenced.indexOf(note) + 1}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Enhanced Search and Filter */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
              placeholder="Search by title, content, or tags... (supports multiple keywords)"
              className="pl-10 pr-4 bg-slate-900 border-slate-700 text-white h-11"
            />
            {search && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>
        
        {/* Tag Filters */}
        {allTags.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-slate-400" />
            <Button
              variant={tagFilter === null ? "default" : "outline"}
              size="sm"
              onClick={() => setTagFilter(null)}
              className="h-8"
            >
              All ({notes.length})
            </Button>
            {allTags.map(tag => {
              const count = notes.filter(n => n.tags?.includes(tag)).length;
              return (
                <Button
                  key={tag}
                  variant={tagFilter === tag ? "default" : "outline"}
                  size="sm"
                  onClick={() => setTagFilter(tag === tagFilter ? null : tag)}
                  className="h-8"
                >
                  {tag} ({count})
                </Button>
              );
            })}
          </div>
        )}
        
        {/* Search Results Info */}
        {(search || tagFilter) && (
          <div className="text-sm text-slate-400">
            Found {filteredNotes.length} {filteredNotes.length === 1 ? 'note' : 'notes'}
            {search && <span> matching "{search}"</span>}
            {tagFilter && <span> tagged with "{tagFilter}"</span>}
          </div>
        )}
      </div>

      {/* Notes Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-slate-400">Loading notes...</div>
      ) : filteredNotes.length === 0 ? (
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4">
              <FileText className="w-8 h-8 text-slate-600" />
            </div>
            <h3 className="text-lg font-semibold text-slate-300 mb-2">No notes found</h3>
            <p className="text-slate-500 text-center max-w-sm mb-6">
              {search || tagFilter ? 'Try adjusting your filters' : 'Start building your trading knowledge base'}
            </p>
            <Button onClick={() => setIsCreateModalOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create First Note
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedNotes.map(note => (
            <NoteCard 
              key={note.id} 
              note={note}
              onView={() => setViewingNote(note)}
              onEdit={() => setEditingNote(note)}
              onDelete={() => deleteNoteMutation.mutate(note.id)}
            />
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {(isCreateModalOpen || editingNote) && (
        <NoteModal
          note={editingNote}
          onClose={() => {
            setIsCreateModalOpen(false);
            setEditingNote(null);
          }}
          onSave={(data) => {
            if (editingNote) {
              updateNoteMutation.mutate({ 
                id: editingNote.id, 
                data: { ...editingNote, ...data }
              });
            } else {
              createNoteMutation.mutate(data);
            }
          }}
        />
      )}

      {/* View Modal */}
      {viewingNote && (
        <ViewNoteModal
          note={viewingNote}
          onClose={() => setViewingNote(null)}
          onEdit={() => {
            setEditingNote(viewingNote);
            setViewingNote(null);
          }}
          onDelete={() => deleteNoteMutation.mutate(viewingNote.id)}
        />
      )}
    </div>
  );
}

function NoteCard({ note, onView, onEdit, onDelete }) {
  const typeConfig = {
    text: { icon: FileText, color: 'from-blue-500 to-cyan-500', bgColor: 'bg-blue-500/10' },
    pdf: { icon: FileUp, color: 'from-red-500 to-orange-500', bgColor: 'bg-red-500/10' },
    image: { icon: ImageIcon, color: 'from-green-500 to-emerald-500', bgColor: 'bg-green-500/10' }
  };

  const config = typeConfig[note.type] || typeConfig.text;
  const Icon = config.icon;

  return (
    <Card className="bg-slate-900 border-slate-800 hover:border-slate-700 transition-all group">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className={`p-2 rounded-lg ${config.bgColor}`}>
            <Icon className={`w-5 h-5 bg-gradient-to-r ${config.color} bg-clip-text text-transparent`} />
          </div>
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              size="sm"
              variant="ghost"
              onClick={onEdit}
              className="h-8 w-8 p-0"
            >
              <Edit className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onDelete}
              className="h-8 w-8 p-0 text-red-400 hover:text-red-300"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <CardTitle className="text-lg text-white mt-2 line-clamp-2">
          {note.title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {note.content && (
          <div 
            className="text-slate-400 text-sm mb-3 line-clamp-3"
            dangerouslySetInnerHTML={{ __html: note.content }}
          />
        )}
        {note.tags && note.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {note.tags.slice(0, 3).map(tag => (
              <Badge key={tag} variant="secondary" className="text-xs">
                {tag}
              </Badge>
            ))}
            {note.tags.length > 3 && (
              <Badge variant="secondary" className="text-xs">
                +{note.tags.length - 3}
              </Badge>
            )}
          </div>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={onView}
          className="w-full"
        >
          <Eye className="w-4 h-4 mr-2" />
          View Details
        </Button>
      </CardContent>
    </Card>
  );
}

function NoteModal({ note, onClose, onSave }) {
  const [formData, setFormData] = useState({
    title: note?.title || '',
    content: note?.content || '',
    type: note?.type || 'text',
    tags: note?.tags?.join(', ') || '',
    file_url: note?.file_url || ''
  });
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [generatingTags, setGeneratingTags] = useState(false);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const result = await UploadFile({ file });
      setFormData(prev => ({ ...prev, file_url: result.file_url }));
      setUploadedFile(file);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleAITagging = async () => {
    if (!formData.title && !formData.content) return;
    
    setGeneratingTags(true);
    try {
      const response = await InvokeLLM({
        prompt: `Based on this trading journal note, suggest 3-5 relevant tags and extract 5-10 key searchable keywords.

Title: ${formData.title}
Content: ${formData.content}

Return as JSON.`,
        response_json_schema: {
          type: "object",
          properties: {
            tags: { type: "array", items: { type: "string" } },
            keywords: { type: "array", items: { type: "string" } }
          }
        }
      });
      
      setFormData(prev => ({ 
        ...prev, 
        tags: prev.tags ? `${prev.tags}, ${response.tags.join(', ')}` : response.tags.join(', '),
        keywords: response.keywords
      }));
    } catch (error) {
      console.error('AI tagging failed:', error);
    } finally {
      setGeneratingTags(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const tagsArray = formData.tags
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    onSave({
      title: formData.title,
      content: formData.content,
      type: formData.type,
      tags: tagsArray,
      file_url: formData.file_url,
      keywords: formData.keywords || []
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <Card className="bg-slate-900 border-slate-800 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-2xl text-white">
              {note ? 'Edit Note' : 'Create Note'}
            </CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Type Selection */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                Note Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: 'text', icon: FileText, label: 'Text' },
                  { value: 'pdf', icon: FileUp, label: 'PDF' },
                  { value: 'image', icon: ImageIcon, label: 'Image' }
                ].map(({ value, icon: Icon, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, type: value }))}
                    className={`p-3 rounded-lg border-2 transition-all ${
                      formData.type === value
                        ? 'border-purple-500 bg-purple-500/10'
                        : 'border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <Icon className="w-5 h-5 mx-auto mb-1 text-slate-400" />
                    <div className="text-xs text-slate-300">{label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <label className="text-sm font-medium text-slate-300 mb-2 block">
                Title *
              </label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="Enter note title..."
                className="bg-slate-800 border-slate-700 text-white"
                required
              />
            </div>

            {/* File Upload (for PDF/Image) */}
            {(formData.type === 'pdf' || formData.type === 'image') && (
              <div>
                <label className="text-sm font-medium text-slate-300 mb-2 block">
                  Upload File
                </label>
                <div className="border-2 border-dashed border-slate-700 rounded-lg p-6 text-center hover:border-slate-600 transition-colors">
                  <input
                    type="file"
                    accept={formData.type === 'pdf' ? '.pdf' : 'image/*'}
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <Upload className="w-8 h-8 mx-auto mb-2 text-slate-500" />
                    <div className="text-sm text-slate-400">
                      {uploading ? 'Uploading...' : uploadedFile ? uploadedFile.name : 'Click to upload'}
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* Rich Text Content (for text notes) */}
            {formData.type === 'text' && (
              <div>
                <label className="text-sm font-medium text-slate-300 mb-2 block">
                  Content
                </label>
                <div className="bg-slate-800 border border-slate-700 rounded-md overflow-hidden">
                  <ReactQuill
                    value={formData.content}
                    onChange={(value) => setFormData(prev => ({ ...prev, content: value }))}
                    placeholder="Write your note content with rich formatting..."
                    theme="snow"
                    modules={{
                      toolbar: [
                        [{ 'header': [1, 2, 3, false] }],
                        ['bold', 'italic', 'underline', 'strike'],
                        [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                        ['blockquote', 'code-block'],
                        [{ 'color': [] }, { 'background': [] }],
                        ['link'],
                        ['clean']
                      ]
                    }}
                    className="text-white min-h-[250px] quill-dark"
                  />
                </div>
              </div>
            )}

            {/* AI-Powered Tags */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-slate-300">
                  Tags (comma-separated)
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAITagging}
                  disabled={generatingTags || (!formData.title && !formData.content)}
                  className="h-8"
                >
                  <Sparkles className="w-4 h-4 mr-1" />
                  {generatingTags ? 'Generating...' : 'AI Suggest Tags'}
                </Button>
              </div>
              <Input
                value={formData.tags}
                onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
                placeholder="strategy, supply-demand, psychology..."
                className="bg-slate-800 border-slate-700 text-white"
              />
              <p className="text-xs text-slate-500 mt-1">
                Add tags manually or use AI to generate suggestions based on your content
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-gradient-to-r from-purple-600 to-pink-600"
                disabled={uploading}
              >
                {note ? 'Update' : 'Create'} Note
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function ViewNoteModal({ note, onClose, onEdit, onDelete }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <Card className="bg-slate-900 border-slate-800 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-2xl text-white">{note.title}</CardTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onEdit}>
                <Edit className="w-4 h-4 mr-2" />
                Edit
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onDelete}
                className="text-red-400 hover:text-red-300"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Rating */}
          <div className="pb-3 border-b border-slate-800">
            <div className="text-xs text-slate-400 mb-2">Rate this note</div>
            <NoteRating noteId={note.id} />
          </div>

          {/* Tags */}
          {note.tags && note.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {note.tags.map(tag => (
                <Badge key={tag} variant="secondary">
                  <Tag className="w-3 h-3 mr-1" />
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {/* Stats */}
          {note.reference_count > 0 && (
            <div className="text-xs text-slate-400 flex items-center gap-2">
              <TrendingUp className="w-3 h-3" />
              Referenced {note.reference_count} time{note.reference_count !== 1 ? 's' : ''} in trades
            </div>
          )}

          {/* Rich Text Content */}
          {note.type === 'text' && note.content && (
            <div className="prose prose-invert max-w-none bg-slate-800/50 p-4 rounded-lg">
              <div 
                className="text-slate-300 ql-editor"
                dangerouslySetInnerHTML={{ __html: note.content }}
              />
            </div>
          )}

          {note.type === 'pdf' && note.file_url && (
            <div className="space-y-3">
              <a
                href={note.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors"
              >
                <FileUp className="w-4 h-4" />
                Open PDF
                <Download className="w-4 h-4" />
              </a>
            </div>
          )}

          {note.type === 'image' && note.file_url && (
            <div className="rounded-lg overflow-hidden border border-slate-800">
              <img 
                src={note.file_url} 
                alt={note.title}
                className="w-full h-auto"
              />
            </div>
          )}

          {/* Metadata */}
          <div className="pt-4 border-t border-slate-800 text-xs text-slate-500">
            <div>Created: {new Date(note.created_at).toLocaleString()}</div>
            {note.updated_at && (
              <div>Updated: {new Date(note.updated_at).toLocaleString()}</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}