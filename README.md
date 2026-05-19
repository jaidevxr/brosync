# BroSync

> 🎵 **Social music sync platform** — listen to music together with friends in real-time, share playlists, and vibe in sync across devices.

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)](https://typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Backend-3FCF8E?style=flat-square&logo=supabase)](https://supabase.com)

## What is this?

BroSync is a **real-time social music listening platform** that lets you and your friends listen to music together, perfectly synchronized. Built with TanStack Start and Supabase real-time subscriptions, it supports YouTube and Spotify track sharing with synchronized playback across all connected users.

## Features

- 🎧 **Synchronized Playback** — everyone hears the same thing at the same time
- 🔗 **YouTube & Spotify** — share tracks from major platforms
- 👥 **Real-time Rooms** — create listening rooms and invite friends
- 📱 **Cross-Platform** — works on web and Android (via Capacitor)
- 🔐 **Authentication** — secure user accounts via Supabase Auth
- ⚡ **Server-Side Rendering** — TanStack Start with Cloudflare Workers

## Tech Stack

- **Frontend**: React 19, TypeScript, TanStack Start + Router
- **Backend**: Supabase (Real-time + Auth), Express, Cloudflare Workers
- **Music**: YouTube DL, Spotify URL Info, play-dl
- **Mobile**: Capacitor (Android)
- **UI**: Radix UI, Tailwind CSS, shadcn/ui
- **Deployment**: Cloudflare / Vercel

## Getting Started

```bash
git clone https://github.com/jaidevxr/brosync.git
cd brosync
npm install
npm run dev
```

## License

MIT
