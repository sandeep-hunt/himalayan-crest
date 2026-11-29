@extends('admin.layout')
@section('title', 'Chat Conversations')
@section('crumb', 'Enquiries')

@section('content')
<p class="muted intro">Every conversation with the chat assistant on the website, from start to end. Each visitor gives their name and mobile number (email is optional) before chatting. Newest first; <strong>bold</strong> = new messages you have not opened yet.</p>

<form class="toolbar" method="get">
  <label class="search">@include('admin.partials.icon', ['name' => 'search'])<input type="search" name="q" value="{{ request('q') }}" placeholder="Search name, mobile or email…" /></label>
  <label class="filter">
    <span class="filter__label">Show</span>
    <select name="status" onchange="this.form.submit()">
      <option value="">All conversations</option>
      <option value="unread" @selected(request('status') === 'unread')>New ({{ $unread }})</option>
    </select>
  </label>
  <span class="toolbar__count">{{ $chats->total() }} {{ $chats->total() === 1 ? 'conversation' : 'conversations' }}</span>
</form>

<div class="table-wrap">
<table class="table table--list chat-table">
  <thead><tr><th>Visitor</th><th>Mobile</th><th>Email</th><th>Messages</th><th>Last message</th><th class="col-actions"><span class="sr-only">Actions</span></th></tr></thead>
  <tbody>
  @forelse ($chats as $c)
    <tr class="{{ $c->is_read ? '' : 'is-unread' }}">
      <td data-label="Visitor">
        <a class="strong" href="{{ route('admin.chats.show', $c) }}">{{ $c->name }}</a>
        @unless ($c->is_read)<span class="chat-new">New</span>@endunless
        <span class="cell-sub">Started {{ $c->created_at->timezone(config('cms.timezone'))->format('d M Y, H:i') }}</span>
      </td>
      <td data-label="Mobile"><a href="tel:{{ preg_replace('/[^0-9+]/', '', $c->phone) }}">{{ $c->phone }}</a></td>
      <td data-label="Email">@if ($c->email)<a href="mailto:{{ $c->email }}">{{ $c->email }}</a>@else<span class="muted">—</span>@endif</td>
      <td data-label="Messages">{{ $c->message_count }}</td>
      <td data-label="Last message">{{ optional($c->last_message_at)->diffForHumans() ?? '—' }}</td>
      <td class="col-actions">
        <a class="icon-btn" href="{{ route('admin.chats.show', $c) }}" title="Open conversation">@include('admin.partials.icon', ['name' => 'eye'])<span class="sr-only">Open</span></a>
        <form method="post" action="{{ route('admin.chats.destroy', $c) }}" data-confirm="Delete the conversation with {{ $c->name }}? This cannot be undone.">
          @csrf @method('DELETE')
          <button class="icon-btn icon-btn--danger" title="Delete">@include('admin.partials.icon', ['name' => 'trash'])<span class="sr-only">Delete</span></button>
        </form>
      </td>
    </tr>
  @empty
    <tr><td colspan="6" class="empty">@if (request()->filled('q') || request()->filled('status')) Nothing matches. <a href="{{ route('admin.chats.index') }}">Show all</a>. @else No conversations yet. They appear here as soon as a visitor starts the chat on the website. @endif</td></tr>
  @endforelse
  </tbody>
</table>
</div>
{{ $chats->links('admin.partials.pagination') }}
@endsection
