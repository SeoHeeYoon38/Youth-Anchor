package kr.haven.youthanchor;

import android.os.Build;
import android.os.Bundle;
import androidx.appcompat.app.AppCompatDelegate;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO);
        super.onCreate(savedInstanceState);
        if (getBridge() != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getBridge().getWebView().getSettings().setAlgorithmicDarkeningAllowed(false);
        }
    }
}
