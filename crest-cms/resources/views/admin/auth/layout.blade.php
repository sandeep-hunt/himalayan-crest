<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>@yield('title') · Crest Himalaya CMS</title>
  @include('admin.partials.favicon')
  <link rel="stylesheet" href="{{ asset('cms-assets/admin.css') }}?v=13" />
</head>
<body class="login-page">
  <main class="login">
    <div class="login__brand">
      <svg viewBox="0 0 100 120" aria-hidden="true"><path d="M49.6 3.4 96.2 11.8V73Q95.2 80.5 88.4 86.2L49.6 115.8 10.8 86.2Q4 80.5 3 73V11.8z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="miter"/><path d="M49.1 29.7 49.7 29.9 49.7 30.5 63.1 49.7 64 49.4 71.2 40.1 73.3 38.4 77.6 45.1 92.2 65.7 93.3 66.9 91 65.7 81.7 57.6 81.1 57.8 82 62.5 82 63.7 81.7 63.4 73 45.9 72.4 45.9 71.5 46.8 66 53.5 65.7 54.4 74.4 67.2 74.4 68.9 73.5 71.8 63.4 59.3 62.8 60.2 63.4 61.6 64.8 69.8 56.7 57 56.1 57.6 56.4 62.2 56.4 69.5 56.7 70.1 56.1 70.1 48 59.3 48 59 50.3 58.7 50.9 58.1 50 42.2 49.7 39.2 49.1 38.7 25 70.9 24.4 70.9 24.4 64.2 22.4 59.6 16 65.1 17.2 59 16.9 57.8 6.4 66.9 10.5 61 21.2 47.4 23.3 49.1 29.1 55.8z" fill="#ECE2D0"/></svg>
      <p><strong>CREST HIMALAYA</strong><span>Content Manager</span></p>
    </div>
    <div class="login__card">
      <h1>@yield('title')</h1>
      @hasSection('lede')<p class="login__lede">@yield('lede')</p>@endif
      @if (session('status'))<p class="auth-status" role="status">{{ session('status') }}</p>@endif
      @if ($errors->any())
        <div class="auth-errors" role="alert">@foreach ($errors->all() as $e)<p>{{ $e }}</p>@endforeach</div>
      @endif
      @yield('content')
    </div>
    @hasSection('below')<p class="login__below">@yield('below')</p>@endif
  </main>
  <script>
    // show / hide password buttons
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-reveal]");
      if (!b) return;
      const input = document.getElementById(b.dataset.reveal);
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      b.textContent = show ? "Hide" : "Show";
      b.setAttribute("aria-pressed", String(show));
    });
  </script>
</body>
</html>
