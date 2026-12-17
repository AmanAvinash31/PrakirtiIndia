import { motion, useReducedMotion } from 'framer-motion'
// The asymmetrical wing cycle keeps each small silhouette readable against the mist.
const wings = [
  'M0 5 Q5 4 10 10 Q16 3 22 4 Q15 6 10 12 Q6 7 0 5Z',
  'M0 10 Q6 8 10 10 Q15 7 22 8 Q16 9 10 12 Q6 10 0 10Z',
  'M0 14 Q6 9 10 10 Q14 9 22 13 Q15 11 10 12 Q6 11 0 14Z',
]
export default function Flock() {
  const reduced = useReducedMotion()
  if (reduced) return null
  return (
    <div className="flock" aria-hidden>
      {[
        [0, 28, 16],
        [39, 40, 21],
        [77, 15, 14],
        [96, 44, 12],
        [133, 4, 17],
        [162, 23, 11],
        [193, 0, 8],
      ].map(([x, y, w], i) => (
        <motion.svg
          key={x}
          viewBox="0 0 22 18"
          width={w}
          style={{ left: x + 'px', top: y + 'px' }}
          animate={{ y: [-2, 4, -2], rotate: [-9, 6, -9] }}
          transition={{ duration: 3 + i * 0.63, delay: i * 0.18, repeat: Infinity }}
        >
          <motion.path
            fill="currentColor"
            initial={{ d: wings[0] }}
            animate={{ d: [...wings, wings[1], wings[0]] }}
            transition={{
              duration: 0.95 + (i % 3) * 0.17,
              repeat: Infinity,
              repeatDelay: 1.9 + i * 0.3,
              delay: i * 0.19,
            }}
          />
        </motion.svg>
      ))}
    </div>
  )
}
