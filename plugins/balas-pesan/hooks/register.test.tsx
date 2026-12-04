import { expect, test } from 'claude-code/testing'

test('Balas → kartu di atas input → pesan yang dibalas ikut terkirim', async ($, on) => {
  const contexts: (readonly string[] | undefined)[] = []
  on('prompt.submit', (_, e) => {
    contexts.push(e.context)
    return { text: e.text, context: e.context }
  })

  const bubble = await $.ui.mount({
    plugin: 'balas-pesan',
    surface: 'desktop',
    component: 'AssistantMessage',
    requestId: 'm1',
    props: { text: 'Dapur nenek **indo**.', isFirstOfReply: true },
  })
  await bubble.press({ key: 'balas' })

  const band = await $.ui.mount({
    plugin: 'balas-pesan',
    surface: 'desktop',
    component: 'AbovePrompt',
    props: {
      hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6,
      bodyColumns: 80, scroll: { offset: 0, bodyRows: 6 }, view: {},
    },
  })
  expect(JSON.stringify(await band.drawn())).toContain('Membalas Claude')
  expect(JSON.stringify(await band.drawn())).toContain('Dapur nenek indo.')

  await $.prompt.submit({ text: 'Maksudnya gimana?', wait: false, origin: { kind: 'composer' } })
  expect(contexts[0]?.at(-1)).toContain('Dapur nenek **indo**.')
  expect(JSON.stringify(await band.drawn())).not.toContain('Membalas Claude')

  await bubble.unmount()
  await band.unmount()
})

test('✕ Batal menghapus kartu balasan', async $ => {
  const bubble = await $.ui.mount({
    plugin: 'balas-pesan',
    surface: 'desktop',
    component: 'AssistantMessage',
    requestId: 'm2',
    props: { text: 'Pesan apa saja', isFirstOfReply: true },
  })
  await bubble.press({ key: 'balas' })
  const band = await $.ui.mount({
    plugin: 'balas-pesan',
    surface: 'desktop',
    component: 'AbovePrompt',
    props: {
      hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6,
      bodyColumns: 80, scroll: { offset: 0, bodyRows: 6 }, view: {},
    },
  })
  expect(await band.find({ key: 'batal' })).toBeDefined()
  await band.press({ key: 'batal' })
  expect(JSON.stringify(await band.drawn())).not.toContain('Membalas Claude')
  await bubble.unmount()
  await band.unmount()
})

test('Balas pesan sendiri → kartu "Membalas Anda" → Claude diberi tahu itu revisi', async ($, on) => {
  const contexts: (readonly string[] | undefined)[] = []
  on('prompt.submit', (_, e) => {
    contexts.push(e.context)
    return { text: e.text, context: e.context }
  })
  const mine = await $.ui.mount({
    plugin: 'balas-pesan',
    surface: 'desktop',
    component: 'UserMessage',
    requestId: 'u1',
    props: { text: 'Besok rapat jam 9', origin: { kind: 'composer' }, isExpanded: true },
  })
  await mine.press({ key: 'balas' })
  const band = await $.ui.mount({
    plugin: 'balas-pesan',
    surface: 'desktop',
    component: 'AbovePrompt',
    props: {
      hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 6,
      bodyColumns: 80, scroll: { offset: 0, bodyRows: 6 }, view: {},
    },
  })
  expect(JSON.stringify(await band.drawn())).toContain('Membalas Anda')
  await $.prompt.submit({ text: 'Ralat: jam 10', wait: false, origin: { kind: 'composer' } })
  expect(contexts[0]?.at(-1)).toContain('pesan_pengguna_yang_dibalas')
  expect(contexts[0]?.at(-1)).toContain('Besok rapat jam 9')
  await mine.unmount()
  await band.unmount()
})

test('pesan Anda dari aplikasi (bridge/sdk) juga dapat tombol Balas', async $ => {
  for (const kind of ['bridge', 'sdk'] as const) {
    const mine = await $.ui.mount({
      plugin: 'balas-pesan',
      surface: 'desktop',
      component: 'UserMessage',
      requestId: `u-${kind}`,
      props: { text: 'tes', origin: { kind }, isExpanded: true },
    })
    expect(await mine.find({ key: 'balas' })).toBeDefined()
    await mine.unmount()
  }
})
