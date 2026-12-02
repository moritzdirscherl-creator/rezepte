import type { IngredientGroup, Step } from '../data/schema'
import { formatAmount } from '../lib/parse/ingredient'

export function IngredientList({ groups, factor = 1 }: { groups: IngredientGroup[]; factor?: number }) {
  if (!groups.length) return <p className="text-muted italic">Noch keine Zutaten.</p>
  return (
    <div className="space-y-4">
      {groups.map((g, gi) => (
        <div key={gi} className="print-avoid-break">
          {g.group && <h3 className="mb-1 text-lg font-semibold">{g.group}</h3>}
          <ul className="print-ingredients divide-y divide-line/70">
            {g.items.map((item, i) => {
              const amount = formatAmount(item, factor)
              return (
                <li key={i} className="flex gap-3 py-1.5">
                  <span className="w-24 shrink-0 text-right font-semibold tabular-nums">{amount}</span>
                  <span>
                    {item.name}
                    {item.note && <span className="text-muted">, {item.note}</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

export function StepList({ steps }: { steps: Step[] }) {
  if (!steps.length) return <p className="text-muted italic">Noch keine Zubereitung.</p>
  const blocks: { group?: string; steps: Step[] }[] = []
  for (const step of steps) {
    const last = blocks[blocks.length - 1]
    if (last && last.group === step.group) last.steps.push(step)
    else blocks.push({ group: step.group, steps: [step] })
  }
  let counter = 0
  return (
    <div className="space-y-5">
      {blocks.map((b, bi) => (
        <div key={bi}>
          {b.group && <h3 className="mb-2 text-lg font-semibold">{b.group}</h3>}
          <ol className="space-y-3">
            {b.steps.map((s, i) => {
              counter++
              return (
                <li key={i} className="print-avoid-break flex gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
                    {counter}
                  </span>
                  <p className="leading-relaxed">{s.text}</p>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </div>
  )
}
