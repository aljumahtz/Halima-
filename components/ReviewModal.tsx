import React, { useState, useEffect } from 'react';
import { Product, Review, User } from '../types';
import { dbService } from '../services/db';
import { notificationService } from '../services/notificationService';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  user: User | null;
  onAuthTrigger: () => void;
}

export const ReviewModal: React.FC<ReviewModalProps> = ({
  isOpen,
  onClose,
  product,
  user,
  onAuthTrigger,
}) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && product) {
      setIsLoadingReviews(true);
      setError(null);
      dbService
        .getProductReviews(product.id)
        .then(setReviews)
        .catch(() => setReviews([]))
        .finally(() => setIsLoadingReviews(false));
    }
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onAuthTrigger();
      return;
    }
    if (rating === 0 || !comment.trim()) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const saved = await dbService.addProductReview(
        product.id,
        product.name,
        user,
        rating,
        comment
      );
      setReviews((prev) => [saved, ...prev]);
      setRating(0);
      setComment('');
      notificationService.notify('Asante!', 'Your review is now live on Firestore.', 'success');
    } catch {
      setError('Could not post review. Make sure this product is seeded in Firestore and you are signed in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[170] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-white rounded-[2.5rem] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-slide-up">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <img src={product.image} className="w-12 h-12 rounded-xl object-cover" alt={product.name} />
            <div>
              <h2 className="text-xl font-black text-slate-900">Customer Reviews</h2>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">{product.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center">
                <span>Live Reviews</span>
                <span className="ml-2 bg-slate-100 px-2 py-0.5 rounded-full text-[10px]">{reviews.length}</span>
              </h3>

              {isLoadingReviews ? (
                <p className="text-xs text-slate-400 font-bold py-6">Loading reviews...</p>
              ) : reviews.length > 0 ? (
                reviews.map((rev) => (
                  <div key={rev.id} className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 bg-sky-100 text-[#003d7a] rounded-lg flex items-center justify-center text-[10px] font-black uppercase">
                          {rev.userName.charAt(0)}
                        </div>
                        <span className="text-xs font-bold text-slate-900">{rev.userName}</span>
                      </div>
                      <span className="text-[10px] font-bold text-slate-400">{rev.date}</span>
                    </div>
                    <div className="flex items-center space-x-0.5 mb-2">
                      {[...Array(5)].map((_, i) => (
                        <svg
                          key={i}
                          className={`w-3 h-3 ${i < rev.rating ? 'text-amber-400 fill-current' : 'text-slate-200 fill-current'}`}
                          viewBox="0 0 20 20"
                        >
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      ))}
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed italic">"{rev.comment}"</p>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 opacity-60">
                  <p className="text-sm font-bold text-slate-400">Be the first to review this device!</p>
                </div>
              )}
            </div>

            <div className="bg-slate-50 rounded-[2rem] p-6 border border-slate-100 h-fit sticky top-0">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest mb-5">Write a Review</h3>
              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-bold">{error}</div>
              )}
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">
                    Your Rating
                  </label>
                  <div className="flex items-center space-x-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(star)}
                        className="transition-transform hover:scale-110"
                      >
                        <svg
                          className={`w-8 h-8 ${
                            star <= (hoverRating || rating)
                              ? 'text-amber-400 fill-current'
                              : 'text-slate-300 fill-current'
                          }`}
                          viewBox="0 0 20 20"
                        >
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">
                    Your Comment
                  </label>
                  <textarea
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your experience with battery, camera, or delivery..."
                    rows={4}
                    maxLength={1000}
                    className="w-full bg-white border border-slate-200 rounded-2xl p-4 text-sm focus:ring-2 focus:ring-[#00559c] focus:outline-none resize-none"
                  />
                </div>

                {!user ? (
                  <button
                    type="button"
                    onClick={onAuthTrigger}
                    className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#003d7a]"
                  >
                    Sign In to Post Review
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting || rating === 0}
                    className="w-full bg-[#003d7a] text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#00559c] disabled:opacity-50"
                  >
                    {isSubmitting ? 'Posting...' : 'Post Review'}
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
