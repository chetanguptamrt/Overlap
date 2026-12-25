const byId = id => document.getElementById(id)
const labels = { compatible: 'Compatible', incompatible: 'Incompatible', 'execution-error': 'Execution error' }

function element(tag, text, className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = className
  return node
}

function select(report, index) {
  byId('title').textContent = report.scenario
  Array.from(byId('scenarios').children).forEach((item, i) => {
    item.setAttribute('aria-pressed', String(i === index))
  })
  const detail = byId('detail')
  detail.replaceChildren()
  for (const step of report.steps) {
    const row = element('div', '', 'step')
    row.append(element('span', step.version === 'v1' ? 'Old' : 'New', 'version'),
      element('code', step.name), element('span', step.status, 'badge ' + step.status))
    detail.append(row)
    if (step.observation) {
      const { expected, observed } = step.observation
      if (typeof observed === 'string') {
        row.append(element('code', observed))
        if (step.status === 'failed') {
          detail.append(element('div', observed === 'missing'
            ? 'The expected Redis key was missing at the deadline.'
            : 'The Redis value differed from the expected result at the deadline.', 'notice failed'))
        }
        continue
      }
      row.append(element('code', 'HTTP ' + observed.status))
      if (step.status === 'failed') {
        const reason = expected.status !== observed.status
          ? 'Expected HTTP ' + expected.status + ', received HTTP ' + observed.status + '.'
          : 'Unexpected response fields: ' + observed.mismatches.join(', ')
        detail.append(element('div', reason, 'notice failed'))
      }
    }
  }
  for (const error of report.errors) {
    detail.append(element('div', error.phase + ' · ' + error.kind, 'notice error'))
  }
}

function render({ reports, revisions }) {
  const verdict = reports.some(r => r.verdict === 'execution-error') ? 'execution-error'
    : reports.some(r => r.verdict === 'incompatible') ? 'incompatible' : 'compatible'
  byId('summary').hidden = false
  byId('verdict').className = verdict
  byId('verdict').textContent = labels[verdict]
  byId('refs').textContent = 'old ' + revisions.old.slice(0, 8) + ' → new ' + revisions.new.slice(0, 8)
  byId('counts').replaceChildren()
  for (const [key, label] of Object.entries(labels)) {
    const count = reports.filter(report => report.verdict === key).length
    const group = element('div', '')
    group.append(element('small', label), element('strong', count, key))
    byId('counts').append(group)
  }
  function applyFilter() {
    const filter = byId('filter').value
    list(filter ? reports.filter(report => report.verdict === filter) : reports, filter || verdict)
  }
  byId('filter').onchange = applyFilter
  applyFilter()
}

function list(reports, verdict) {
  byId('scenarios').replaceChildren()
  if (!reports.length) {
    byId('title').textContent = 'Execution details'
    byId('detail').replaceChildren()
    byId('scenarios').append(element('p', 'No scenarios match this filter.', 'empty'))
    return
  }
  reports.forEach((report, i) => {
    const button = element('button', report.scenario, 'scenario')
    const result = element('div', '', 'result')
    result.append(element('span', labels[report.verdict], 'badge ' + report.verdict),
      element('small', report.steps.length + (report.steps.length === 1 ? ' step' : ' steps')))
    button.append(result)
    button.onclick = () => select(report, i)
    byId('scenarios').append(button)
  })
  const index = reports.findIndex(r => r.verdict === verdict)
  select(reports[index], index)
}

async function load(repeat) {
  byId('run').disabled = true
  byId('message').textContent = repeat ? 'Running scenarios…' : 'Loading results…'
  try {
    const response = repeat ? await fetch('/run', { method: 'POST' }) : await fetch('/report')
    if (!response.ok) throw new Error()
    render(await response.json())
    byId('message').textContent = ''
  } catch {
    byId('message').textContent = 'Could not refresh results. Check the local server and configuration.'
  } finally {
    byId('run').disabled = false
  }
}
byId('run').onclick = () => load(true)
load(false)
