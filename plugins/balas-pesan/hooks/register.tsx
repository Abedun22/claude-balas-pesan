import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { ReplyTarget } from '../types'

const target = atom({ plugin: 'balas-pesan', key: 'target' } as const, null)
const sent = atom({ plugin: 'balas-pesan', key: 'sent' } as const, {})

// Warna tema: ikut tema terang/gelap aplikasi.
const ACCENT = 'suggestion'
const EDGE = 'promptBorder'
const SNIPPET = 140

// Teks tiap bubble Claude yang sudah digambar, menurut requestId-nya
// (menu klik kanan hanya tahu id baris).
const texts = new Map<string, string>()

function snippetOf(text: string): string {
  const flat = text
    .replace(/```[\s\S]*?```/g, '[kode]')
    .replace(/[#*_`>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return flat.length > SNIPPET ? `${flat.slice(0, SNIPPET).trimEnd()}…` : flat
}

function targetOf(text: string): ReplyTarget {
  return { text, snippet: snippetOf(text) }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'balas',
      description:
        'Balas pesan Claude: /balas (terakhir), /balas 3 (ke-3 dari akhir), /balas kata (yang memuat kata itu), /balas batal',
    })
    return next(e)
  })

  // Tombol "Balas" di setiap bubble Claude: muncul saat hover, selalu ada di ponsel.
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const original = await next(e)
    const text = e.props.text
    if (text.trim() === '') return original
    texts.set(e.requestId, text)

    const { Box, Button, Text } = $.ui.resolve(e)
    const touch = e.surface === 'mobile'

    return (
      <Box key={`balas:${e.requestId}`} flexDirection="column">
        {original}
        <Box display={touch ? 'flex' : 'none'} hover={{ display: 'flex' }}>
          <Button key="balas" onPress={() => update($, target, () => targetOf(text))}>
            <Text dimColor>↩ Balas</Text>
          </Button>
        </Box>
      </Box>
    )
  })

  // Klik kanan / tekan lama pada bubble Claude.
  on('ui.render', { component: 'ContextMenu' }, ($, e, next) => {
    const row = e.props.row
    const text =
      row?.component === 'AssistantMessage' ? texts.get(row.requestId) : undefined
    if (text === undefined) return next(e)

    const { Button } = $.ui.resolve(e)
    return (
      <Button key="balas" onPress={() => update($, target, () => targetOf(text))}>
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
          <Text color={ACCENT} bold>Membalas Claude</Text>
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
    if (t === null || e.command !== undefined || e.origin.kind !== 'composer') {
      return next(e)
    }

    const note =
      'Pengguna sedang membalas pesan Anda (Claude) sebelumnya berikut ini; ' +
      'pesannya di atas adalah tanggapan atas pesan ini:\n' +
      `<pesan_yang_dibalas>\n${t.text}\n</pesan_yang_dibalas>`
    const result = await next({ ...e, context: [...(e.context ?? []), note] })

    if (result.drop === undefined) {
      await update($, sent, old => {
        const entries = Object.entries({ ...old, [e.text]: t.snippet })
        return Object.fromEntries(entries.slice(-50))
      })
      await update($, target, () => null)
    }
    return result
  })

  // Kartu kutipan di atas bubble pesan Anda yang merupakan balasan.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const original = await next(e)
    const snippet = (await read($, sent))[e.props.text]
    if (snippet === undefined) return original

    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" borderStyle="round" borderColor={EDGE}>
          <Box width={1} flexShrink={0} backgroundColor={ACCENT} />
          <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0} paddingX={1}>
            <Text color={ACCENT} bold>Claude</Text>
            <Text dimColor wrap="truncate-end">{snippet}</Text>
          </Box>
        </Box>
        {original}
      </Box>
    )
  })

  // Cadangan tanpa mouse: /balas memilih pesan yang dibalas.
  on('command.run', { command: 'balas' }, async ($, e) => {
    const all = await $.session.messages({ last: 200 })
    if ('deny' in all) return { text: 'Riwayat percakapan tidak bisa dibaca.' }

    const replies = all
      .filter(m => m.role === 'assistant' && m.text.trim() !== '')
      .reverse()
    if (replies.length === 0) return { text: 'Belum ada pesan Claude untuk dibalas.' }

    const arg = e.args.trim()
    if (arg === 'batal') {
      await update($, target, () => null)
      return { text: 'Balasan dibatalkan.' }
    }
    let picked: string | undefined
    if (arg === '') picked = replies[0]?.text
    else if (/^\d+$/.test(arg)) picked = replies[Number(arg) - 1]?.text
    else {
      const needle = arg.toLowerCase()
      picked = replies.find(m => m.text.toLowerCase().includes(needle))?.text
    }
    if (picked === undefined) return { text: `Pesan "${arg}" tidak ditemukan.` }

    const chosen = targetOf(picked)
    await update($, target, () => chosen)
    return { text: `Membalas: ${chosen.snippet}` }
  })
}
