import { Component, Input, Output, EventEmitter } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { Sort } from '@angular/material/sort';

export interface TableColumn {
  key: string;
  label: string;
  sortable?: boolean;
  type?: 'text' | 'date' | 'datetime' | 'number' | 'boolean' | 'actions' | 'array' | 'status';
  width?: string;
}

export interface TableAction {
  label: string;
  icon?: string;
  color?: 'primary' | 'accent' | 'warn';
  action: (item: any) => void;
  condition?: (item: any) => boolean;
}

@Component({
  selector: 'app-data-table',
  template: `
    <div class="table-container">
      <mat-table [dataSource]="data" matSort (matSortChange)="onSort($event)">
        <ng-container *ngFor="let column of columns" [matColumnDef]="column.key">
          <mat-header-cell *matHeaderCellDef [mat-sort-header]="column.sortable ? column.key : null">
            {{ column.label }}
          </mat-header-cell>
          <mat-cell *matCellDef="let element">
            <ng-container [ngSwitch]="column.type">
              <span *ngSwitchCase="'date'">{{ element[column.key] | date:'short' }}</span>
              <span *ngSwitchCase="'boolean'">{{ element[column.key] ? 'Yes' : 'No' }}</span>
              <div *ngSwitchCase="'actions'" class="table-actions">
                <button 
                  *ngFor="let action of actions"
                  mat-icon-button
                  [color]="action.color || 'primary'"
                  [matTooltip]="action.label"
                  (click)="action.action(element)">
                  <mat-icon>{{ action.icon }}</mat-icon>
                </button>
              </div>
              <span *ngSwitchDefault>{{ element[column.key] }}</span>
            </ng-container>
          </mat-cell>
        </ng-container>

        <mat-header-row *matHeaderRowDef="displayedColumns"></mat-header-row>
        <mat-row *matRowDef="let row; columns: displayedColumns;"></mat-row>
      </mat-table>

      <mat-paginator
        *ngIf="showPagination"
        [length]="totalCount"
        [pageSize]="pageSize"
        [pageSizeOptions]="pageSizeOptions"
        [pageIndex]="pageIndex"
        (page)="onPageChange($event)">
      </mat-paginator>
    </div>
  `,
  styles: [`
    .table-container {
      width: 100%;
    }

    .table-actions {
      display: flex;
      gap: 4px;
    }

    mat-table {
      width: 100%;
    }
  `]
})
export class DataTableComponent {
  @Input() data: any[] = [];
  @Input() columns: TableColumn[] = [];
  @Input() actions?: TableAction[];
  @Input() showPagination = true;
  @Input() totalCount = 0;
  @Input() pageSize = 10;
  @Input() pageIndex = 0;
  @Input() pageSizeOptions = [5, 10, 25, 50];

  @Output() sortChange = new EventEmitter<Sort>();
  @Output() pageChange = new EventEmitter<PageEvent>();

  get displayedColumns(): string[] {
    return this.columns.map(col => col.key);
  }

  onSort(sort: Sort): void {
    this.sortChange.emit(sort);
  }

  onPageChange(event: PageEvent): void {
    this.pageChange.emit(event);
  }
}