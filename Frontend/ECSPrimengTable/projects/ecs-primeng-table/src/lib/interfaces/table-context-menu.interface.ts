import { ITableButton } from './table-button.interface';

export interface ITableContextMenuOption extends Pick<ITableButton, 'label' | 'icon' | 'enabledCondition'> {
    value: string | number;
    styleClass?: string;
    style?: Record<string, string | number>;
    /** Row field to compare using strict equality. Missing/null fields disable the option. */
    conditionCol?: string;
    /** Accepted values, OR-combined. Required when conditionCol is set. */
    conditionValues?: readonly (string | number | boolean)[];
}

export interface ITableContextMenu {
    /** POST endpoint receiving { rowID, value }. Any successful HTTP response reloads the current query. */
    url: string;
    options: ITableContextMenuOption[];
    /** Accessible name of the compact row menu trigger on tablet/mobile. */
    label?: string;
}

export interface ITableContextMenuRequest {
    rowID: string | number;
    value: string | number;
}
