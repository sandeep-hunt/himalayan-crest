<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Fields;
use App\Support\Settings;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    private function group(string $group): array
    {
        $def = config("cms.settings.$group");
        abort_unless($def, 404);

        return $def + ['key' => $group];
    }

    public function edit(string $group = 'company')
    {
        $def = $this->group($group);
        $groups = config('cms.settings');
        $values = Settings::all();

        return view('admin.settings.form', compact('def', 'groups', 'values'));
    }

    public function update(Request $request, string $group)
    {
        $def = $this->group($group);
        $request->validate(Fields::rules($def['fields'], 'settings'), [], Fields::attributeNames($def['fields'], 'settings'));
        $values = Fields::values($def['fields'], $request, 'settings', Settings::all(), 'settings');

        // Removing the Google Translate key while other languages are shown would block every save
        if ($group === 'translate' && array_key_exists('google_translate_key', $values) && empty($values['google_translate_key'])) {
            $shown = array_filter(\App\Support\Locales::all(), fn ($l, $code) => $code !== 'en' && $l['enabled'], ARRAY_FILTER_USE_BOTH);
            if ($shown) {
                return back()->withErrors(['settings.google_translate_key' => 'The key cannot be removed while these languages are shown on the website: '
                    .implode(', ', array_column($shown, 'name')).'. Hide them in Languages first.']);
            }
        }

        foreach ($values as $key => $value) {
            Settings::set($key, $value);
        }

        return redirect()->route('admin.settings.edit', $group)->with('success', $def['label'].' saved.');
    }
}
