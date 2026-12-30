import React, { useEffect, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, SearchX } from 'lucide-react';
import { countView, usePost } from '@/hooks/usePosts';
import { useAuth } from '@/contexts/AuthContext';
import { Comments, PostActions, PostHeader, PostMedia, PostTags } from '@/components/features/ContentCard';
import { FollowButton } from '@/components/features/RightSidebar';
import { Avatar, Verified } from '@/components/common/Avatar';
import { EmptyState, ErrorState, PostSkeleton } from '@/components/common/Page';
import { nameOf, plural } from '@/lib/format';
import { extractSoundFromTags } from '@/lib/soundMetadata';

const PostDetail: React.FC = () => {
  const { id } = useParams(); const go = useNavigate(); const { user } = useAuth(); const { data: post, isLoading, error, refetch } = usePost(id); const talk = useRef<HTMLDivElement>(null);
  useEffect(() => { if (id) countView('post', id); }, [id]);
  useEffect(() => { if (post?.title) document.title = `${post.title} · Umurage Hub`; return () => { document.title = 'Umurage Hub'; }; }, [post?.title]);
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? go(-1) : go('/'));
  if (isLoading) return <PostSkeleton />;
  if (!post) return (error as any)?.code === 'not_found' ? <EmptyState icon={<SearchX size={24} />} title="This post is no longer here" text="It may have been deleted by the person who shared it." action={<Link to="/" className="btn-gold">Back to the feed</Link>} /> : <ErrorState error={error} onRetry={refetch} />;
  const a = post.author; const { sound } = extractSoundFromTags(post.tags);
  return (
    <div className="animate-fade-in space-y-5">
      <button onClick={back} className="btn-quiet -ml-3"><ArrowLeft size={17} /> Back</button>
      <article className="umurage-card">
        <PostHeader post={post} onDeleted={() => go('/', { replace: true })} />
        <h1 className="px-4 pb-4 pt-4 text-2xl font-bold leading-tight sm:px-5">{post.title}</h1>
        <PostMedia post={post} full />
        <div className="space-y-4 px-4 pt-4 sm:px-5">
          {(post.type === 'book' || post.type === 'document') && post.media_url && <a href={post.media_url} target="_blank" rel="noopener noreferrer" className="btn-gold w-full"><BookOpen size={17} /> Open the {post.type}</a>}
          {sound && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-umurage-border bg-umurage-surface p-3"><p className="min-w-0 flex-1 text-sm"><span className="block truncate font-medium">{sound.title}</span><span className="block truncate text-xs text-umurage-muted">{sound.artist}</span></p><audio src={sound.url} controls preload="none" className="h-10 w-full sm:w-64" /></div>}
          {post.description && <p className="whitespace-pre-line break-words text-[1.02rem] leading-[1.75] text-umurage-cream/90">{post.description}</p>}
          <PostTags post={post} max={12} />
        </div>
        <div className="mt-3 border-t border-umurage-border"><PostActions post={post} onComment={() => talk.current?.querySelector('input')?.focus()} /></div>
      </article>
      {user?.id !== post.user_id && <section className="umurage-card flex items-center gap-4 p-4 sm:p-5"><Link to={`/profile?user=${a.id}`}><Avatar src={a.avatar_url} name={nameOf(a)} size={56} /></Link><div className="min-w-0 flex-1"><Link to={`/profile?user=${a.id}`} className="flex items-center gap-1.5 font-semibold hover:text-umurage-gold">{nameOf(a)}{a.verified && <Verified type={a.verified_type} />}</Link>{a.bio && <p className="line-clamp-2 text-sm text-umurage-muted">{a.bio}</p>}<p className="text-xs text-umurage-subtle">{plural(a.followers_count || 0, 'follower')}</p></div><FollowButton id={a.id} /></section>}
      <section ref={talk} className="umurage-card p-4 sm:p-5"><h2 className="mb-4 font-semibold">{post.comments_count ? plural(post.comments_count, 'comment') : 'Comments'}</h2><Comments post={post} /></section>
    </div>
  );
};
export default PostDetail;
