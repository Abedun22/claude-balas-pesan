export type Author = 'claude' | 'anda'

export type ReplyTarget = {
  text: string
  snippet: string
  // Pemilik pesan yang dibalas; tidak ada pada nilai lama = Claude.
  from?: Author
}

export type SentReply = { from: Author; snippet: string }

declare module 'claude-code' {
  interface PluginState {
    'balas-pesan': {
      // Pesan yang sedang dibalas; null kalau tidak ada.
      target: ReplyTarget | null
      // Versi lama: teks pesan Anda -> potongan pesan Claude yang dibalasnya.
      sent: Record<string, string>
      // Teks pesan Anda -> pesan yang dibalasnya (Claude atau pesan Anda sendiri).
      replies: Record<string, SentReply>
    }
  }
}
