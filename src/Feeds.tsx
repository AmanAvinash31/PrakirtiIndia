import { RefreshCw, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { sources, status, providers, type Provider } from '../shared/domain'
import { useFeeds, fmt, date } from './data'
import { Heading, More } from './common'
export function FeedStrip({ compact = false, only }: { compact?: boolean; only?: Provider }) {
  const { data, loading, messages, refresh } = useFeeds()
  return (
    <div className={compact ? 'feedstrip compact' : 'feedstrip'}>
      {(only ? [only] : providers).map((p) => {
        const run = data[p]?.run
        return (
          <div className="feeditem" key={p}>
            <div className="sectionline">
              <div>
                <strong>{sources[p].name}</strong>{' '}
                <span className="status" data-ok={status(run) === 'Available'}>
                  {loading[p] ? 'Loading' : status(run)}
                </span>
              </div>
              <button
                className="refresh"
                title={'Refresh ' + sources[p].name}
                aria-label={'Refresh ' + sources[p].name}
                onClick={() => refresh(p)}
                disabled={loading[p]}
              >
                <RefreshCw size={15} className={loading[p] ? 'animate-spin' : ''} />
                {!compact && ' Refresh'}
              </button>
            </div>
            {!compact && (
              <>
                <p>
                  {sources[p].topic} · {fmt(run?.fetched)} observations
                </p>
                <p>{run?.origin}</p>
                <p>Last success · {date(run?.lastSuccess)}</p>
              </>
            )}
            <p>Latest · {date(run?.latest)}</p>
            <span className="message" role="status">
              {messages[p] || run?.error}
            </span>
          </div>
        )
      })}
    </div>
  )
}
export function Operations() {
  const { data } = useFeeds()
  return (
    <div className="content">
      <Heading
        label="Transparency"
        title="Data operations"
        text="The latest ingestion attempt for each provider. Feed freshness follows observation time. A successful request can still return old records."
      >
        <More to="/live-feeds">Live feeds</More>
      </Heading>
      <div className="wrap">
        <FeedStrip />
        <div className="panel">
          <h3>Execution details</h3>
          <p className="meta">
            Target intervals are configuration values. Scheduler execution has not been verified on a
            hosted project.
          </p>
          <div className="tablebox">
            <table>
              <thead>
                <tr>
                  {[
                    'Provider',
                    'Last attempt',
                    'Target',
                    'Fetched',
                    'Inserted',
                    'Updated',
                    'Rejected',
                    'Duration',
                    'API health',
                  ].map((n) => (
                    <th key={n}>{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {providers.map((p) => {
                  const r = data[p]?.run
                  return (
                    <tr key={p}>
                      <td>
                        <a href={sources[p].url}>{sources[p].name} ↗</a>
                      </td>
                      <td>{date(r?.time)}</td>
                      <td>{sources[p].mins} min</td>
                      {[r?.fetched, r?.inserted, r?.updated, r?.failed].map((v, i) => (
                        <td key={i}>{fmt(v)}</td>
                      ))}
                      <td>{fmt(r?.duration)} ms</td>
                      <td>{!r ? 'Unknown' : r.error ? 'Error' : 'Responded'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="meta">
            Fetched counts valid, distinct, in-scope observations. Rejections include invalid
            measurements and failed station requests. Updated counts matching keys written again.
          </p>
        </div>
        <Link className="more" to="/about#sources">
          Data policy and limitations <ArrowUpRight size={16} />
        </Link>
        <Link className="more mt-3" to="/review">
          Moderator access <ArrowUpRight size={16} />
        </Link>
      </div>
    </div>
  )
}
