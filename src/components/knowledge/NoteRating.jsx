import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';

export default function NoteRating({ noteId }) {
  const queryClient = useQueryClient();
  const [hoveredStar, setHoveredStar] = useState(0);

  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: () => null /* TODO: replace with useAuth() */
  });

  const { data: userRating } = useQuery({
    queryKey: ['note-rating', noteId, currentUser?.email],
    queryFn: async () => {
      if (!currentUser) return null;
      const ratings = await entities.NoteRating.list();
      return ratings.find(r => r.note_id === noteId && r.user_email === currentUser.email);
    },
    enabled: !!currentUser && !!noteId
  });

  const { data: note } = useQuery({
    queryKey: ['note', noteId],
    queryFn: async () => {
      const notes = await entities.Note.list();
      return notes.find(n => n.id === noteId);
    },
    enabled: !!noteId
  });

  const rateMutation = useMutation({
    mutationFn: async (rating) => {
      if (userRating) {
        await entities.NoteRating.update(userRating.id, { rating });
      } else {
        await entities.NoteRating.create({
          note_id: noteId,
          user_email: currentUser.email,
          rating
        });
      }

      // Recalculate average rating
      const allRatings = await entities.NoteRating.list();
      const noteRatings = allRatings.filter(r => r.note_id === noteId);
      const avgRating = noteRatings.reduce((sum, r) => sum + r.rating, 0) / noteRatings.length;

      await entities.Note.update(noteId, {
        rating: avgRating,
        rating_count: noteRatings.length
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['note-rating'] });
      queryClient.invalidateQueries({ queryKey: ['note'] });
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    }
  });

  if (!currentUser) return null;

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            onMouseEnter={() => setHoveredStar(star)}
            onMouseLeave={() => setHoveredStar(0)}
            onClick={() => rateMutation.mutate(star)}
            className="transition-transform hover:scale-110"
          >
            <Star
              className={`w-5 h-5 ${
                star <= (hoveredStar || userRating?.rating || 0)
                  ? 'fill-yellow-400 text-yellow-400'
                  : 'text-slate-600'
              }`}
            />
          </button>
        ))}
      </div>
      {note && note.rating_count > 0 && (
        <div className="text-xs text-slate-400">
          {note.rating.toFixed(1)} ({note.rating_count} {note.rating_count === 1 ? 'rating' : 'ratings'})
        </div>
      )}
    </div>
  );
}