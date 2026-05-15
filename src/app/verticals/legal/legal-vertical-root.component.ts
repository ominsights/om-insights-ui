/**
 * Legal vertical route host mounted under My Business vertical routes. It keeps
 * legal-owned pages inside the vertical boundary and renders the child outlet.
 */
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-legal-vertical-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalVerticalRootComponent {}
