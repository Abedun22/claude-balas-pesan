import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Author, ReplyTarget } from '../types'

const target = atom({ plugin: 'balas-pesan', key: 'target' } as const, null)
const sent = atom({ plugin: 'balas-pesan', key: 'sent' } as const, {})
const replies = atom({ plugin: 'balas-pesan', key: 'replies' } as const, {})

// Warna tema: ikut tema terang/gelap aplikasi.
const ACCENT = 'suggestion'
const EDGE = 'promptBorder'
const SNIPPET = 140

// Teks tiap bubble yang sudah digambar, menurut requestId-nya
// (menu klik kanan hanya tahu id baris).
const texts = new Map<string, string>()

const NAME: Record<Author, string> = { claude: 'Claude', anda: 'Anda' }

// Asal pesan yang benar-benar ditulis orangnya: kotak input di terminal,
// aplikasi (lewat bridge / SDK), atau pesan lama tanpa cap asal.
const PERSON = new Set(['composer', 'bridge', 'sdk', 'unclassified'])

function snippetOf(text: string): string {
  const flat = text
    .replace(/```[\s\S]*?```/g, '[kode]')
    .replace(/[#*_`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return flat.length > SNIPPET ? `${flat.slice(0, SNIPPET).trimEnd()}…` : flat
}

function targetOf(text: string, from: Author): ReplyTarget {
  return { text, snippet: snippetOf(text), from }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'balas',
      description:
        'Balas pesan Claude: /balas (terakhir), /balas 3 (ke-3 dari akhir), /balas kata (yang memuat kata itu), /balas saya (pesan Anda sendiri), /balas batal',
    })
    return next(e)
  })

  // Tombol "Balas" di setiap bubble Claude: muncul saat hover, selalu ada di ponsel.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const original = await next(e)
    const text = e.props.text
    if (text.trim() === '') return original
    texts.set(`claude:${e.requestId}`, text)

    const { Box, Button, Text } = $.ui.resolve(e)
    const touch = e.surface === 'mobile'

    return (
      <Box key={`balas:${e.requestId}`} flexDirection="column">
        {original}
        <Box display={touch ? 'flex' : 'none'} hover={{ display: 'flex' }}>
          <Button key="balas" onPress={() => update($, target, () => targetOf(text, 'claude'))}>
            <Text dimColor>↩ Balas</Text>
          </Button>
        </Box>
      </Box>
    )
  })

  // Klik kanan / tekan lama pada bubble Claude.
  on('ui.render', { component: 'ContextMenu' }, ($, e, next) => {
    const row = e.props.row
    const from: Author | undefined =
      row?.component === 'AssistantMessage' ? 'claude'
      : row?.component === 'UserMessage' ? 'anda'
      : undefined
    const text = from && row ? texts.get(`${from}:${row.requestId}`) : undefined
    if (from === undefined || text === undefined) return next(e)

    const { Button } = $.ui.resolve(e)
    return (
      <Button key="balas" onPress={() => update($, target, () => targetOf(text, from))}>
        ↩ Balas
      </Button>
    )
  })

  // Kartu "Membalas Claude" di atas kotak input, seperti WhatsApp.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const t = await read($, target)
    if (t === null) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" borderStyle="round" borderColor={EDGE}>
        <Box width={1} flexShrink={0} backgroundColor={ACCENT} />
        <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0} paddingX={1}>
          <Text color={ACCENT} bold>{`Membalas ${NAME[t.from ?? 'claude']}`}</Text>
          <Text dimColor wrap="truncate-end">{t.snippet}</Text>
        </Box>
        <Box flexShrink={0} paddingRight={1}>
          <Button key="batal" label="✕ Batal" onPress={() => update($, target, () => null)} />
        </Box>
      </Box>
    )
  })

  // Saat Anda mengirim: pesan yang dibalas ikut ke Claude (tak terlihat di layar).
  on('prompt.submit', async ($, e, next) => {
    const t = await read($, target)
    if (t === null || e.command !== undefined || !PERSON.has(e.origin.kind)) {
      return next(e)
    }

    const from = t.from ?? 'claude'
    const note =
      from === 'claude'
        ? 'Pengguna sedang membalas pesan Anda (Claude) sebelumnya berikut ini; ' +
          'pesannya di atas adalah tanggapan atas pesan ini:\n' +
          `<pesan_yang_dibalas>\n${t.text}\n</pesan_yang_dibalas>`
        : 'Pengguna sedang membalas pesannya sendiri yang ia kirim sebelumnya (berikut ini): ' +
          'pesannya di atas merevisi, meralat, atau menindaklanjuti pesan itu. ' +
          'Perlakukan pesan lama itu dengan koreksi dari pesan baru:\n' +
          `<pesan_pengguna_yang_dibalas>\n${t.text}\n</pesan_pengguna_yang_dibalas>`
    const result = await next({ ...e, context: [...(e.context ?? []), note] })

    if (result.drop === undefined) {
      await update($, replies, old => {
        const entries = Object.entries({ ...old, [e.text]: { from, snippet: t.snippet } })
        return Object.fromEntries(entries.slice(-50))
      })
      await update($, target, () => null)
    }
    return result
  })

  // Bubble pesan Anda: kartu kutipan (kalau ia sebuah balasan) dan tombol "Balas".
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const original = await next(e)
    const text = e.props.text
    const own = PERSON.has(e.props.origin.kind) && e.props.from === undefined && text.trim() !== ''
    const legacy = (await read($, sent))[text]
    const quoted = (await read($, replies))[text] ??
      (legacy === undefined ? undefined : { from: 'claude' as const, snippet: legacy })
    if (!own && quoted === undefined) return original
    if (own) texts.set(`anda:${e.requestId}`, text)

    const { Box, Button, Text } = $.ui.resolve(e)
    const touch = e.surface === 'mobile'

    return (
      <Box key={`balas-anda:${e.requestId}`} flexDirection="column">
        {quoted !== undefined && (
          <Box flexDirection="row" borderStyle="round" borderColor={EDGE}>
            <Box width={1} flexShrink={0} backgroundColor={ACCENT} />
            <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0} paddingX={1}>
              <Text color={ACCENT} bold>{NAME[quoted.from]}</Text>
              <Text dimColor wrap="truncate-end">{quoted.snippet}</Text>
            </Box>
          </Box>
        )}
        {original}
        {own && (
          <Box display={touch ? 'flex' : 'none'} hover={{ display: 'flex' }} justifyContent="flex-end">
            <Button key="balas" onPress={() => update($, target, () => targetOf(text, 'anda'))}>
              <Text dimColor>↩ Balas</Text>
            </Button>
          </Box>
        )}
      </Box>
    )
  })

  // Cadangan tanpa mouse: /balas memilih pesan yang dibalas.
  on('command.run', { command: 'balas' }, async ($, e) => {
    let arg = e.args.trim()
    if (arg === 'batal') {
      await update($, target, () => null)
      return { text: 'Balasan dibatalkan.' }
    }

    const all = await $.session.messages({ last: 200 })
    if ('deny' in all) return { text: 'Riwayat percakapan tidak bisa dibaca.' }

    const from: Author = /^saya\b/i.test(arg) ? 'anda' : 'claude'
    if (from === 'anda') arg = arg.replace(/^saya\s*/i, '')
    const role = from === 'anda' ? 'user' : 'assistant'
    const pool = all
      .filter(m => m.role === role && m.text.trim() !== '' && !/^\s*(\/|<)/.test(m.text))
      .reverse()
    if (pool.length === 0) return { text: `Belum ada pesan ${NAME[from]} untuk dibalas.` }

    let picked: string | undefined
    if (arg === '') picked = pool[0]?.text
    else if (/^\d+$/.test(arg)) picked = pool[Number(arg) - 1]?.text
    else {
      const needle = arg.toLowerCase()
      picked = pool.find(m => m.text.toLowerCase().includes(needle))?.text
    }
    if (picked === undefined) return { text: `Pesan "${arg}" tidak ditemukan.` }

    const chosen = targetOf(picked, from)
    await update($, target, () => chosen)
    return { text: `Membalas ${NAME[from]}: ${chosen.snippet}` }
  })
}
