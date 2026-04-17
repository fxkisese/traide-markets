import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle2, EyeOff, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

export default function ModerationPage() {
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();
  // User is available from useAuth() hook - no useEffect needed

  const { data: reports = [] } = useQuery({
    queryKey: ['reports'],
    queryFn: () => entities.Report.list('-created_date'),
    initialData: []
  });

  const { data: posts = [] } = useQuery({
    queryKey: ['posts'],
    queryFn: () => entities.Post.list('-created_date'),
    initialData: []
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => entities.User.list(),
    initialData: []
  });

  const resolveReportMutation = useMutation({
    mutationFn: async ({ reportId, action }) => {
      await entities.Report.update(reportId, { status: 'resolved' });
      if (action === 'hide') {
        const report = reports.find(r => r.id === reportId);
        await entities.Post.update(report.post_id, { is_hidden: true });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    }
  });

  const deletePostMutation = useMutation({
    mutationFn: async (postId) => {
      await entities.Post.delete(postId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    }
  });

  const pendingReports = reports.filter(r => r.status === 'pending');

  if (currentUser?.role !== 'admin') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-12 text-center">
            <AlertTriangle className="w-16 h-16 text-orange-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">Access Denied</h3>
            <p className="text-slate-400">Only administrators can access the moderation panel.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-bold text-white mb-2">Content Moderation</h1>
        <p className="text-slate-400">Review and manage reported content</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="text-xs text-slate-400 mb-1">Pending Reports</div>
            <div className="text-2xl font-bold text-orange-400">{pendingReports.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="text-xs text-slate-400 mb-1">Total Reports</div>
            <div className="text-2xl font-bold text-white">{reports.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-slate-900 border-slate-800">
          <CardContent className="p-4">
            <div className="text-xs text-slate-400 mb-1">Hidden Posts</div>
            <div className="text-2xl font-bold text-rose-400">
              {posts.filter(p => p.is_hidden).length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending Reports */}
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader className="border-b border-slate-800">
          <CardTitle className="text-white">Pending Reports</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          {pendingReports.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              No pending reports. All caught up!
            </div>
          ) : (
            <div className="space-y-4">
              {pendingReports.map(report => {
                const post = posts.find(p => p.id === report.post_id);
                const reporter = users.find(u => u.email === report.reporter_email);
                const postAuthor = users.find(u => u.email === post?.user_email);

                if (!post) return null;

                return (
                  <div key={report.id} className="p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <Badge variant="destructive" className="mb-2">
                          {report.reason}
                        </Badge>
                        <div className="text-xs text-slate-400">
                          Reported by {reporter?.username || reporter?.full_name || 'User'} on{' '}
                          {format(new Date(report.created_date), 'MMM d, yyyy')}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => resolveReportMutation.mutate({ reportId: report.id, action: 'dismiss' })}
                        >
                          <CheckCircle2 className="w-4 h-4 mr-1" />
                          Dismiss
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => resolveReportMutation.mutate({ reportId: report.id, action: 'hide' })}
                        >
                          <EyeOff className="w-4 h-4 mr-1" />
                          Hide Post
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            if (confirm('Delete this post permanently?')) {
                              deletePostMutation.mutate(post.id);
                            }
                          }}
                        >
                          <Trash2 className="w-4 h-4 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>

                    {report.details && (
                      <div className="mb-3 p-3 bg-slate-900/50 rounded text-sm text-slate-300">
                        <div className="text-xs text-slate-500 mb-1">Report Details:</div>
                        {report.details}
                      </div>
                    )}

                    <div className="p-3 bg-slate-900/50 rounded">
                      <div className="text-xs text-slate-500 mb-2">
                        Posted by {postAuthor?.username || postAuthor?.full_name || 'User'}
                      </div>
                      <p className="text-sm text-slate-200">{post.content}</p>
                      {post.images?.length > 0 && (
                        <div className="flex gap-2 mt-2">
                          {post.images.map((url, idx) => (
                            <img
                              key={idx}
                              src={url}
                              alt="Post"
                              className="w-20 h-20 object-cover rounded"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}