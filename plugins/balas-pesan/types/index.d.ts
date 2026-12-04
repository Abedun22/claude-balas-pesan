export type ReplyTarget = { text: string; snippet: string }

declare module 'claude-code' {
  interface PluginState {
    'balas-pesan': {
      // Pesan Claude yang sedang dibalas; null kalau tidak ada.
      target: ReplyTarget | null
      // Teks pesan Anda -> potongan pesan Claude yang dibalasnya, untuk kartu di bubble Anda.
      sent: Record<string, string>
    }
  }
}
