import { news } from '@/data/news';

/** What's new, for phones that don't have it yet. The website is always put online before the update for phones. */
export const GET = () => Response.json({ news: news.slice(0, 10) }, { headers: { 'Cache-Control': 'no-store' } });
