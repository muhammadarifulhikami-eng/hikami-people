package id.hikami.attend;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.net.wifi.ScanResult;
import android.net.wifi.WifiManager;
import android.os.Build;

import androidx.core.app.ActivityCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.util.List;

@CapacitorPlugin(name = "HikamiSecurityPlugin")
public class HikamiSecurityPlugin extends Plugin {

    @PluginMethod
    public void checkEnvironment(PluginCall call) {
        JSObject ret = new JSObject();
        boolean isMockLocation = false;
        boolean isRooted = checkRooted();
        JSArray bssids = new JSArray();

        Context ctx = getContext();

        // 1. Cek Mock Location / Fake GPS
        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (lm != null && ActivityCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            Location loc = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            if (loc != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    isMockLocation = loc.isMock();
                } else {
                    isMockLocation = loc.isFromMockProvider();
                }
            }
        }

        // 2. Pindai Wi-Fi BSSID Router sekitar
        WifiManager wm = (WifiManager) ctx.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wm != null && ActivityCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            List<ScanResult> results = wm.getScanResults();
            if (results != null) {
                for (ScanResult sr : results) {
                    if (sr.BSSID != null) {
                        bssids.put(sr.BSSID.toUpperCase());
                    }
                }
            }
        }

        ret.put("isMockLocation", isMockLocation);
        ret.put("isRooted", isRooted);
        ret.put("bssids", bssids);
        call.resolve(ret);
    }

    private boolean checkRooted() {
        String[] paths = {
            "/system/app/Superuser.apk",
            "/sbin/su",
            "/system/bin/su",
            "/system/xbin/su",
            "/data/local/xbin/su",
            "/data/local/bin/su"
        };
        for (String path : paths) {
            if (new File(path).exists()) return true;
        }
        return false;
    }
}
