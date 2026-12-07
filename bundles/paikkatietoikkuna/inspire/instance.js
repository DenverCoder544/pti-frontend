import { InspireView } from './view/InspireView';
import { MenuItem } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItem';
import { MenuItemFlyout } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemFlyout';
import { MenuItemActivationResult } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemActivationResult';

const MENU_ITEM_ID = 'inspire-item';
const FLYOUT_ID = 'Inspire';
const FLYOUT_MAX_WIDTH = '44em';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';

Oskari.clazz.define('Oskari.mapframework.bundle.inspire.instance',
    function () {
        this.defaultConf.name = 'inspire';
        this.loc = Oskari.getMsg.bind(null, 'inspire');
        this.inspireView = null;
        this.flyout = null;
        this.mainNavigationService = null;
        this.menuItem = null;
    },
    {
        __name: 'inspire',
        start: function () {
            const conf = this.getConfiguration();
            const sandbox = Oskari.getSandbox(conf.sandbox || 'sandbox');
            this.sandbox = sandbox;
            sandbox.register(this);
            if (conf.stateful === true) {
                sandbox.registerAsStateful(this.mediator.bundleId, this);
            }
            this.registerMenuItem();
            this.afterStart(sandbox);
        },
        stop: function () {
            const result = this.unregisterMenuItem();
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }
            const sandbox = this.sandbox;
            sandbox.unregisterStateful(this.mediator.bundleId);
            sandbox.unregister(this);
            this.sandbox = null;
            this.started = false;
        },
        getName: function () {
            return this.__name;
        },
        getTitle: function () {
            return this.loc('tile.title');
        },
        registerMenuItem: function () {
            this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
            if (!this.mainNavigationService) {
                Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
                return;
            }
            this.inspireView = new InspireView(this);
            this.flyout = new MenuItemFlyout({
                extension: this,
                service: this.mainNavigationService,
                id: FLYOUT_ID,
                maxWidth: FLYOUT_MAX_WIDTH,
                onClose: () => this.menuItem?.onClose?.()
            });
            this.menuItem = this.createMenuItem();
            this.mainNavigationService.addMenuItem(this.menuItem);
        },
        unregisterMenuItem: function () {
            if (!this.mainNavigationService) {
                return MenuItemActivationResult.OK;
            }
            const result = this.mainNavigationService.removeMenuItem(this.menuItem.getMenuItemId());
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }
            this.flyout.close();
            this.flyout = null;
            this.inspireView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createMenuItem: function () {
            return new MenuItem({
                id: MENU_ITEM_ID,
                sortOrder: 87,
                name: this.getTitle(),
                tooltip: this.getTitle(),
                setActive: (isActive) => isActive
                    ? this.flyout.open(this.getTitle(), this.inspireView.getContent())
                    : this.flyout.close()
            });
        }
    },
    {
        extend: ['Oskari.userinterface.extension.DefaultExtension']
    }
);
