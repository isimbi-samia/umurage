import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, Play } from 'lucide-react';
import { Post } from '@/hooks/usePosts';
import { Picture } from '@/components/common/Page';
import { count, nameOf } from '@/lib/format';
import { prefetch } from '@/routes';
import { TYPE_ICON, TypeBadge } from './ContentCard';

/** A post as a small card, for grids. */
const PostTile: React.FC<{ post: Post }> = ({ post: p }) => {
  const I = TYPE_ICON[p.type] || TYPE_ICON.article; const pic = p.thumbnail_url || (p.type === 'image' ? p.media_url : null);
  return (
    <Link to={`/post/${p.id}`} onPointerEnter={() => prefetch('/post/x')} className="umurage-card card-link group flex flex-col overflow-hidden">
      <div className="relative aspect-[4/3] bg-umurage-raised">{pic ? <Picture src={pic} alt="" className="absolute inset-0 h-full" imgClassName="group-hover:scale-105 !transition duration-500" /> : <span className="imigongo absolute inset-0 flex items-center justify-center text-umurage-gold/70"><I size={34} /></span>}
        {p.type === 'video' && <span className="absolute inset-0 flex items-center justify-center"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white"><Play size={18} fill="currentColor" className="ml-0.5" /></span></span>}{p.duration && <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 text-2xs font-medium text-white">{p.duration}</span>}</div>
      <div className="flex flex-1 flex-col p-3.5"><div className="mb-1.5"><TypeBadge type={p.type} /></div><h3 className="line-clamp-2 font-semibold leading-snug group-hover:text-umurage-gold">{p.title || 'Untitled'}</h3><p className="mt-auto flex items-center gap-3 pt-2 text-xs text-umurage-subtle"><span className="min-w-0 flex-1 truncate">{nameOf(p.author)}</span><span className="flex items-center gap-1"><Heart size={12} />{count(p.likes_count)}</span><span className="flex items-center gap-1"><Eye size={12} />{count(p.views_count)}</span></p></div>
    </Link>
  );
};
export default PostTile;
