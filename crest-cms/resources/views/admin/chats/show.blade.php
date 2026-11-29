@extends('admin.layout')
@section('title', $chat->name)
@section('crumb')
  <a href="{{ route('admin.chats.index') }}">Chat Conversations</a>
@endsection

@section('actions')
  <form method="post" action="{{ route('admin.chats.destroy', $chat) }}" data-confirm="Delete the conversation with {{ $chat->name }}? This cannot be undone.">
    @csrf @method('DELETE')
    <button class="btn btn--danger-ghost">@include('admin.partials.icon', ['name' => 'trash']) Delete</button>
  </form>
@endsection

@section('content')
@php $tel = preg_replace('/[^0-9+]/', '', $chat->phone); $wa = ltrim($tel, '+'); @endphp
<div class="chat-view">
  <aside class="form-card chat-visitor">
    <h2 class="form-card__title">Visitor details</h2>
    <dl class="chat-dl">
      <dt>Name</dt><dd>{{ $chat->name }}</dd>
      <dt>Mobile</dt><dd><a href="tel:{{ $tel }}">{{ $chat->phone }}</a></dd>
      <dt>Email</dt><dd>@if ($chat->email)<a href="mailto:{{ $chat->email }}">{{ $chat->email }}</a>@else<span class="muted">Not given (skipped)</span>@endif</dd>
      <dt>Started</dt><dd>{{ $chat->created_at->timezone(config('cms.timezone'))->format('d M Y, H:i') }}</dd>
      <dt>Last message</dt><dd>{{ optional($chat->last_message_at?->timezone(config('cms.timezone')))->format('d M Y, H:i') ?? '—' }}</dd>
      <dt>Messages</dt><dd>{{ $chat->message_count }}</dd>
      <dt>Website language</dt><dd>{{ config("cms.locales.{$chat->locale}.name", strtoupper($chat->locale)) }}</dd>
      @if ($chat->page_url)<dt>Page</dt><dd class="chat-dl__wrap">{{ $chat->page_url }}</dd>@endif
    </dl>
    <div class="chat-visitor__actions">
      <a class="btn btn--primary" href="https://wa.me/{{ $wa }}" target="_blank" rel="noopener">WhatsApp</a>
      <a class="btn" href="tel:{{ $tel }}">Call</a>
      @if ($chat->email)<a class="btn" href="mailto:{{ $chat->email }}">Email</a>@endif
    </div>
  </aside>

  <section class="form-card chat-transcript">
    <h2 class="form-card__title">Conversation <small class="muted">({{ $chat->messages->count() }} messages)</small></h2>
    @php $day = null; @endphp
    <div class="transcript">
      @forelse ($chat->messages as $m)
        @php $d = optional(($m->sent_at ?? $m->created_at)?->timezone(config('cms.timezone')))->format('l, d M Y'); @endphp
        @if ($d !== $day)<p class="transcript__day">{{ $d }}</p>@php $day = $d; @endphp @endif
        <div class="bubble bubble--{{ $m->sender === 'visitor' ? 'visitor' : 'bot' }}">
          <span class="bubble__who">{{ $m->sender === 'visitor' ? $chat->name : 'Assistant' }} · {{ optional(($m->sent_at ?? $m->created_at)?->timezone(config('cms.timezone')))->format('H:i') }}</span>
          <div class="bubble__text">{{ $m->text }}</div>
        </div>
      @empty
        <p class="muted">No messages yet.</p>
      @endforelse
    </div>
  </section>
</div>
@endsection
