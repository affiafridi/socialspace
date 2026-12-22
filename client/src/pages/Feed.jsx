import { api } from '../lib/api.js';
import Composer from '../components/Composer.jsx';
import PostList, { usePosts } from '../components/PostList.jsx';
import { EmptyState } from '../components/States.jsx';

export default function Feed() {
  const feed = usePosts((cursor) => api.feed(cursor));

  return (
    <>
      <h1 className="page-title">Home</h1>
      <Composer onPosted={feed.add} />
      <PostList feed={feed} empty={<EmptyState title="No posts yet">Write the first one above.</EmptyState>} />
    </>
  );
}
