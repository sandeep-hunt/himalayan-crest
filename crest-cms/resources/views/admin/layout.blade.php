<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="csrf-token" content="{{ csrf_token() }}" />
  @if (config('cms.multilingual'))<meta name="cms-translate-url" content="{{ route('admin.translate') }}" />@endif
  <meta name="robots" content="noindex, nofollow" />
  <title>@yield('title', 'Dashboard') · Crest Himalaya CMS</title>
  @include('admin.partials.favicon')
  <link rel="stylesheet" href="{{ asset('cms-assets/admin.css') }}?v=22" />
</head>
<body>
@php
  $resources = config('cms.resources');
  $newChats = \App\Models\ChatConversation::where('is_read', false)->count();
  $nav = [
    'Enquiries' => [
      ['label' => 'Chat Conversations', 'icon' => 'chat', 'url' => route('admin.chats.index'), 'active' => request()->routeIs('admin.chats.*'), 'badge' => $newChats ?: null],
    ],
    'Homepage' => [
      ['label' => 'Homepage Sections', 'icon' => 'home', 'url' => route('admin.sections.index'), 'active' => request()->routeIs('admin.sections.*')],
    ],
    'Content' => [],
    'Website' => [
      ...(config('cms.multilingual') ? [['label' => 'Languages', 'icon' => 'globe', 'url' => route('admin.languages.index'), 'active' => request()->routeIs('admin.languages.*')]] : []),
      ['label' => 'Buttons & Labels', 'icon' => 'edit', 'url' => route('admin.ui.edit'), 'active' => request()->routeIs('admin.ui.*')],
      ['label' => 'Settings', 'icon' => 'settings', 'url' => route('admin.settings.edit'), 'active' => request()->routeIs('admin.settings.*')],
    ],
  ];
  foreach ($resources as $key => $r) {
    $nav[$r['group'] ?? 'Content'][] = ['label' => $r['label'], 'icon' => $r['icon'], 'url' => route('admin.resources.index', $key), 'active' => request()->route('resource') === $key];
  }
@endphp
<div class="shell">
  <aside class="side" id="side">
    <a class="side__brand" href="{{ route('admin.dashboard') }}">
      <svg viewBox="0 0 100 120" aria-hidden="true"><path d="M49.6 3.4 96.2 11.8V73Q95.2 80.5 88.4 86.2L49.6 115.8 10.8 86.2Q4 80.5 3 73V11.8z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="miter"/><path d="M49.1 29.7 49.7 29.9 49.7 30.5 63.1 49.7 64 49.4 71.2 40.1 73.3 38.4 77.6 45.1 92.2 65.7 93.3 66.9 91 65.7 81.7 57.6 81.1 57.8 82 62.5 82 63.7 81.7 63.4 73 45.9 72.4 45.9 71.5 46.8 66 53.5 65.7 54.4 74.4 67.2 74.4 68.9 73.5 71.8 63.4 59.3 62.8 60.2 63.4 61.6 64.8 69.8 56.7 57 56.1 57.6 56.4 62.2 56.4 69.5 56.7 70.1 56.1 70.1 48 59.3 48 59 50.3 58.7 50.9 58.1 50 42.2 49.7 39.2 49.1 38.7 25 70.9 24.4 70.9 24.4 64.2 22.4 59.6 16 65.1 17.2 59 16.9 57.8 6.4 66.9 10.5 61 21.2 47.4 23.3 49.1 29.1 55.8z" fill="#ECE2D0"/></svg>
      <span><strong>CREST HIMALAYA</strong><small>Content Manager</small></span>
    </a>
    <nav class="side__nav">
      <a href="{{ route('admin.dashboard') }}" class="{{ request()->routeIs('admin.dashboard') ? 'is-active' : '' }}">@include('admin.partials.icon', ['name' => 'dashboard']) Dashboard</a>
      @foreach ($nav as $group => $links)
        <p class="side__group">{{ $group }}</p>
        @foreach ($links as $l)
          <a href="{{ $l['url'] }}" class="{{ $l['active'] ? 'is-active' : '' }}">@include('admin.partials.icon', ['name' => $l['icon']]) {{ $l['label'] }}@if (! empty($l['badge']))<span class="side__badge" title="New conversations">{{ $l['badge'] }}</span>@endif</a>
        @endforeach
      @endforeach
    </nav>
    <div class="side__foot">
      <a href="{{ route('admin.profile.edit') }}" class="{{ request()->routeIs('admin.profile.*') ? 'is-active' : '' }}" title="Your account: name and password">@include('admin.partials.icon', ['name' => 'user']) {{ auth()->user()->name }}</a>
      <form method="post" action="{{ route('admin.logout') }}">@csrf<button type="submit">@include('admin.partials.icon', ['name' => 'logout']) Log out</button></form>
    </div>
  </aside>

  <div class="main">
    <header class="top">
      <button class="top__burger" type="button" data-toggle-side aria-label="Menu"><span></span><span></span></button>
      <div class="top__title">
        @hasSection('crumb')<p class="crumb">@yield('crumb')</p>@endif
        <h1>@yield('title', 'Dashboard')</h1>
      </div>
      <div class="top__actions">@yield('actions')</div>
    </header>

    @if (session('success'))
      <div class="flash flash--ok" role="status">{{ session('success') }}</div>
    @endif
    @if ($errors->any())
      <div class="flash flash--err" role="alert">
        <strong>Please fix {{ $errors->count() === 1 ? 'this problem' : 'these problems' }}:</strong>
        <ul>@foreach ($errors->all() as $e)<li>{{ $e }}</li>@endforeach</ul>
      </div>
    @endif

    <main class="content">
      @yield('content')
    </main>
  </div>
</div>
<script src="{{ asset('cms-assets/admin.js') }}?v=35" defer></script>
</body>
</html>
