import React from 'react';
import { styled } from 'styled-components';
import { showFlyout } from 'oskari-ui/components/window';
import { InspireView } from './view/InspireView';
import { MenuItem } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItem';
import { MenuItemActivationResult } from 'oskari-frontend/bundles/framework/mainnavigation/component/MenuItemActivationResult';

const MENU_ITEM_ID = 'inspire-item';
const FLYOUT_ID = 'Inspire';
const MAIN_NAVIGATION_SERVICE = 'Oskari.mapframework.bundle.mainnavigation.service.MainNavigationService';
const ATTACH = 'attach';
const CLOSE = 'close';
const FlyoutPadding = styled('div')`
    margin: 0;
    padding: 1.5em 1.5em 1.5em 1.75em;
    max-width: 44em;
`;

Oskari.clazz.define('Oskari.mapframework.bundle.inspire.instance',
    function () {
        this.defaultConf.name = 'inspire';
        this.loc = Oskari.getMsg.bind(null, 'inspire');
        this.inspireView = null;
        this.mainNavigationControls = null;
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
            this.startMainNavigation();
            this.afterStart(sandbox);
        },
        stop: function () {
            const result = this.stopMainNavigation();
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
        startMainNavigation: function () {
            this.mainNavigationService = this.getSandbox().getService(MAIN_NAVIGATION_SERVICE);
            if (!this.mainNavigationService) {
                Oskari.log(this.getName()).warn('MainNavigationService not found, bundle is not added to navigation');
                return;
            }
            this.inspireView = new InspireView(this);
            this.menuItem = this.createMenuItem();
            this.mainNavigationService.addMenuItem(this.menuItem);
        },
        stopMainNavigation: function () {
            if (!this.mainNavigationService) {
                return MenuItemActivationResult.OK;
            }
            const result = this.mainNavigationService.removeMenuItem(this.menuItem.getMenuItemId());
            if (result !== MenuItemActivationResult.OK) {
                return result;
            }
            this.closeMainNavigationFlyout();
            this.inspireView = null;
            this.menuItem = null;
            this.mainNavigationService = null;
            return result;
        },
        createMenuItem: function () {
            const menuItem = new MenuItem({
                id: MENU_ITEM_ID,
                sortOrder: 51,
                name: this.getTitle(),
                tooltip: this.getTitle(),
                onChange: () => this.mainNavigationService?.notifyListeners(),
                onClose: (id) => this.mainNavigationService?.setActive(id, false),
                setActive: (isActive) => {
                    if (isActive) {
                        const opened = this.showMainNavigationFlyout(() => menuItem.onClose?.(MENU_ITEM_ID));
                        return opened ? MenuItemActivationResult.OK : MenuItemActivationResult.FAILED;
                    }
                    this.closeMainNavigationFlyout();
                    return MenuItemActivationResult.OK;
                }
            });
            return menuItem;
        },
        showMainNavigationFlyout: function (onClose) {
            if (this.mainNavigationControls) {
                return true;
            }
            const controls = showFlyout(this.getTitle(), this.getPaddedFlyoutContent(), () => {
                if (this.mainNavigationControls !== controls) {
                    return;
                }
                this.mainNavigationControls = null;
                onClose();
                this.mainNavigationService.notifyLegacyFlyoutState(this, CLOSE);
            }, { id: FLYOUT_ID });
            if (!controls) {
                return false;
            }
            this.mainNavigationControls = controls;
            this.mainNavigationService.notifyLegacyFlyoutState(this, ATTACH);
            return true;
        },
        closeMainNavigationFlyout: function () {
            const controls = this.mainNavigationControls;
            this.mainNavigationControls = null;
            controls?.close();
            if (controls) {
                this.mainNavigationService.notifyLegacyFlyoutState(this, CLOSE);
            }
        },
        getPaddedFlyoutContent: function () {
            return (
                <FlyoutPadding>
                    {this.inspireView.getContent()}
                </FlyoutPadding>
            );
        }
    },
    {
        extend: ['Oskari.userinterface.extension.DefaultExtension']
    }
);
