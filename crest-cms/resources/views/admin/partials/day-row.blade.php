{{--
  One row of a "days" field (itinerary): day title + details, each translated on its own.
  $f    the days field definition     $key  field key in dot notation (e.g. "itinerary")
  $i    row index ('__N__' in the template for new rows)     $row  stored row values
--}}
<li class="day-row" data-day-row>
  <div class="day-row__head">
    <span class="day-row__n" data-day-n>{{ is_int($i) ? $i + 1 : '' }}</span>
    <div class="day-row__tools" data-day-tools>
      <button type="button" class="icon-btn" data-day-move="-1" title="Move up"><span aria-hidden="true">↑</span><span class="sr-only">Move up</span></button>
      <button type="button" class="icon-btn" data-day-move="1" title="Move down"><span aria-hidden="true">↓</span><span class="sr-only">Move down</span></button>
      <button type="button" class="icon-btn icon-btn--danger" data-day-remove title="Remove this day">@include('admin.partials.icon', ['name' => 'trash'])<span class="sr-only">Remove this day</span></button>
    </div>
  </div>
  @foreach ($f['fields'] as $sub)
    @include('admin.partials.field', ['f' => $sub, 'value' => $row[$sub['name']] ?? null, 'prefix' => "$key.$i"])
  @endforeach
</li>
